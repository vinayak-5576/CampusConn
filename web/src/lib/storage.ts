import {
  AppStateData,
  ItemStatus,
  Milestone,
  ProjectItem,
  JobApplication,
  DsaTrack,
  StudySession,
  DailyLogEntry,
  ActivityArea,
  ActivityType,
} from '../types';
import dsaData from '../data/dsa.json';
import { initialDevelopmentMilestones } from '../data/development';
import { initialAiToolsMilestones } from '../data/aiTools';
import { initialCsFundTopics } from '../data/csFundamentals';
import { initialProjects, initialApplications } from '../data/projectsAndApps';
import { supabase } from './supabase';
import type { Json } from '../types/database';
import {
  getLocalDateString,
  getDayName,
  getDayNameFromYMD,
  getFormattedTime,
} from './dateUtils';

export type SyncStatus = 'idle' | 'saving' | 'saved' | 'offline';

export interface SyncSnapshot {
  status: SyncStatus;
  lastSyncedAt: string | null;
  error: string | null;
  conflictBackupAvailable: boolean;
  conflictBackupSavedAt: string | null;
}

export interface NewDailyLogInput {
  area: ActivityArea;
  type: ActivityType;
  action: string;
  title: string;
  subtitle?: string;
  link?: string;
  notes?: string;
  isManual?: boolean;
  date?: string; // Optional YYYY-MM-DD override for manual logs
  incrementActivity?: boolean;
}

export interface ProgressRepo {
  getActiveUserId(): string | null;
  setActiveUser(uid: string): Promise<void>;
  clearSession(): void;
  flushPending(): Promise<boolean>;
  getSyncSnapshot(): SyncSnapshot;
  subscribeSync(callback: (snapshot: SyncSnapshot) => void): () => void;
  restoreConflictBackup(): Promise<boolean>;
  dismissConflictBackup(): void;
  getAll(): Promise<AppStateData | null>;
  updateItem(itemId: string, status: ItemStatus, notes?: string): Promise<void>;
  updateMilestoneConcept(milestoneId: string, conceptId: string, done: boolean): Promise<void>;
  updateMilestoneProof(
    milestoneId: string,
    proof: { done: boolean; repoUrl?: string; liveUrl?: string }
  ): Promise<void>;
  updateCsTopic(topicId: string, completed: boolean, notes?: string): Promise<void>;
  addProject(project: Omit<ProjectItem, 'id'>): Promise<ProjectItem>;
  updateProject(id: string, updates: Partial<ProjectItem>): Promise<void>;
  deleteProject(id: string): Promise<void>;
  addApplication(app: Omit<JobApplication, 'id'>): Promise<JobApplication>;
  updateApplication(id: string, updates: Partial<JobApplication>): Promise<void>;
  deleteApplication(id: string): Promise<void>;
  recordActivity(date?: string, countIncrement?: number): Promise<void>;
  addStudySession(session: Omit<StudySession, 'id' | 'createdAt'>): Promise<StudySession>;
  deleteStudySession(id: string): Promise<void>;
  addDailyLog(entry: NewDailyLogInput): Promise<DailyLogEntry | null>;
  deleteDailyLog(id: string): Promise<void>;
  exportData(): Promise<string>;
  importData(jsonString: string): Promise<boolean>;
  resetAll(): Promise<void>;
  setTheme(theme: 'light' | 'dark'): Promise<void>;
  subscribe(callback: (data: AppStateData | null) => void): () => void;
}

const LEGACY_ACTIVE_UID_KEY = 'campusconnect_active_uid';
const LEGACY_GUEST_STORAGE_KEY = 'campusconnect_prep_guest';
const STORAGE_KEY_PREFIX = 'campusconnect_prep_';

const DEBOUNCE_MS = 1500;
const MAX_WAIT_MS = 10_000;
const BACKOFF_DELAYS_MS = [2000, 4000, 8000, 16000, 30_000];

interface CachedPrepEnvelope {
  version: 2;
  data: AppStateData;
  baseRemoteUpdatedAt: string | null;
  dirty: boolean;
}

interface ConflictBackupEnvelope {
  data: AppStateData;
  savedAt: string;
  baseRemoteUpdatedAt: string | null;
}

function getUserStorageKey(uid: string): string {
  return `${STORAGE_KEY_PREFIX}${uid}`;
}

function getConflictBackupKey(uid: string): string {
  return `${STORAGE_KEY_PREFIX}${uid}_conflict_backup`;
}

// Fast lookup map for DSA items so automatic logs carry rich human-readable titles & links
interface DsaItemMeta {
  title: string;
  sectionTitle: string;
  subsectionTitle: string;
  isTheory?: boolean;
  practice?: string;
  video?: string;
  article?: string;
}

const DSA_ITEM_META_MAP: Record<string, DsaItemMeta> = {};
(dsaData as unknown as DsaTrack[]).forEach((track) => {
  track.sections.forEach((sec) => {
    sec.subsections.forEach((sub) => {
      sub.items.forEach((item) => {
        DSA_ITEM_META_MAP[item.id] = {
          title: item.title,
          sectionTitle: sec.title,
          subsectionTitle: sub.title,
          isTheory: item.links?.isTheory,
          practice: item.links?.practice,
          video: item.links?.video,
          article: item.links?.article,
        };
      });
    });
  });
});

function buildDailyLogEntry(input: NewDailyLogInput): DailyLogEntry {
  const now = new Date();
  const todayLocal = getLocalDateString(now);
  const targetDate = input.date || todayLocal;

  let timestampIso = now.toISOString();
  let formattedTime = getFormattedTime(now);
  let dayName = getDayName(now);

  if (targetDate !== todayLocal) {
    const parts = targetDate.split('-').map((n) => parseInt(n, 10));
    if (parts.length === 3 && !parts.some(isNaN)) {
      const customDate = new Date(
        parts[0],
        parts[1] - 1,
        parts[2],
        now.getHours(),
        now.getMinutes(),
        now.getSeconds()
      );
      timestampIso = customDate.toISOString();
      dayName = getDayNameFromYMD(targetDate);
      formattedTime = getFormattedTime(customDate);
    }
  }

  return {
    id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    timestamp: timestampIso,
    date: targetDate,
    day: dayName,
    time: formattedTime,
    area: input.area,
    type: input.type,
    action: input.action,
    title: input.title,
    ...(input.subtitle ? { subtitle: input.subtitle } : {}),
    ...(input.link ? { link: input.link } : {}),
    ...(input.notes ? { notes: input.notes } : {}),
    ...(input.isManual ? { isManual: true } : {}),
  };
}

function isDuplicateRecentLog(existingLogs: DailyLogEntry[], input: NewDailyLogInput): boolean {
  if (input.isManual) return false;
  const nowMs = Date.now();
  return existingLogs.slice(0, 8).some((log) => {
    const ageMs = nowMs - new Date(log.timestamp).getTime();
    return (
      ageMs >= 0 &&
      ageMs < 60_000 &&
      log.type === input.type &&
      log.title === input.title &&
      log.action === input.action
    );
  });
}

export function getDefaultInitialState(): AppStateData {
  const milestonesRecord: Record<string, Milestone> = {};
  [...initialDevelopmentMilestones, ...initialAiToolsMilestones].forEach((m) => {
    milestonesRecord[m.id] = {
      ...m,
      stack: [...m.stack],
      concepts: m.concepts.map((c) => ({ ...c })),
      proof: { ...m.proof },
    };
  });

  return {
    dsaItems: {},
    milestones: milestonesRecord,
    csFundTopics: initialCsFundTopics.map((topic) => ({ ...topic })),
    projects: initialProjects.map((project) => ({ ...project, stack: [...project.stack] })),
    applications: initialApplications.map((app) => ({ ...app })),
    activityLogs: {},
    studySessions: [],
    dailyLogs: [],
    theme: 'light',
  };
}

function normalizeAppState(raw: unknown): AppStateData {
  const fallback = getDefaultInitialState();
  if (!raw || typeof raw !== 'object') {
    return fallback;
  }
  const parsed = raw as Partial<AppStateData>;
  return {
    ...fallback,
    ...parsed,
    dsaItems: parsed.dsaItems || {},
    milestones: {
      ...fallback.milestones,
      ...(parsed.milestones || {}),
    },
    csFundTopics: parsed.csFundTopics || fallback.csFundTopics,
    projects: parsed.projects || [],
    applications: parsed.applications || [],
    activityLogs: parsed.activityLogs || {},
    studySessions: parsed.studySessions || [],
    dailyLogs: parsed.dailyLogs || [],
    theme: parsed.theme === 'dark' ? 'dark' : 'light',
  };
}

function hasMeaningfulProgress(state: AppStateData): boolean {
  if (Object.keys(state.dsaItems).length > 0) return true;
  if (Object.keys(state.activityLogs).length > 0) return true;
  if (state.projects.length > 0 || state.applications.length > 0) return true;
  if ((state.studySessions?.length ?? 0) > 0) return true;
  if ((state.dailyLogs?.length ?? 0) > 0) return true;
  if (state.theme === 'dark') return true;
  if (state.csFundTopics.some((t) => t.completed || Boolean(t.notes))) return true;
  return Object.values(state.milestones).some(
    (m) => m.proof.done || Boolean(m.proof.repoUrl) || Boolean(m.proof.liveUrl) || m.concepts.some((c) => c.done)
  );
}

function toJsonPayload(state: AppStateData): NonNullable<Json> {
  return JSON.parse(JSON.stringify(state)) as Record<string, Json | undefined>;
}

const DEFAULT_SYNC_SNAPSHOT: SyncSnapshot = {
  status: 'idle',
  lastSyncedAt: null,
  error: null,
  conflictBackupAvailable: false,
  conflictBackupSavedAt: null,
};

export class SupabaseProgressRepo implements ProgressRepo {
  private subscribers: Set<(data: AppStateData | null) => void> = new Set();
  private syncSubscribers: Set<(snapshot: SyncSnapshot) => void> = new Set();

  private activeUid: string | null = null;
  private cachedState: AppStateData | null = null;
  private baseRemoteUpdatedAt: string | null = null;
  private isDirty = false;
  private localRevision = 0;
  private syncGeneration = 0;

  private debounceTimer: number | null = null;
  private maxWaitTimer: number | null = null;
  private retryTimer: number | null = null;
  private retryAttempt = 0;
  private inFlightFlush: Promise<boolean> | null = null;

  private syncSnapshot: SyncSnapshot = { ...DEFAULT_SYNC_SNAPSHOT };

  constructor() {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        localStorage.removeItem(LEGACY_ACTIVE_UID_KEY);
      } catch {
        // Ignore storage errors
      }
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden' && this.activeUid && this.isDirty) {
          void this.flushPending();
        }
      });
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', () => {
        if (this.activeUid && this.isDirty) {
          void this.flushPending();
        }
      });

      window.addEventListener('online', () => {
        if (this.activeUid && this.isDirty) {
          this.retryAttempt = 0;
          void this.flushPending();
        }
      });
    }
  }

  getActiveUserId(): string | null {
    return this.activeUid;
  }

  getSyncSnapshot(): SyncSnapshot {
    return this.syncSnapshot;
  }

  subscribeSync(callback: (snapshot: SyncSnapshot) => void): () => void {
    this.syncSubscribers.add(callback);
    callback(this.syncSnapshot);
    return () => {
      this.syncSubscribers.delete(callback);
    };
  }

  private updateSyncSnapshot(partial: Partial<SyncSnapshot>): void {
    this.syncSnapshot = { ...this.syncSnapshot, ...partial };
    this.syncSubscribers.forEach((cb) => {
      try {
        cb(this.syncSnapshot);
      } catch (e) {
        console.error('Sync subscriber error:', e);
      }
    });
  }

  private clearTimers(): void {
    if (this.debounceTimer !== null) {
      window.clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    if (this.maxWaitTimer !== null) {
      window.clearTimeout(this.maxWaitTimer);
      this.maxWaitTimer = null;
    }
    if (this.retryTimer !== null) {
      window.clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
  }

  clearSession(): void {
    this.syncGeneration += 1;
    this.clearTimers();
    this.activeUid = null;
    this.cachedState = null;
    this.baseRemoteUpdatedAt = null;
    this.isDirty = false;
    this.localRevision = 0;
    this.retryAttempt = 0;
    this.inFlightFlush = null;
    this.updateSyncSnapshot({ ...DEFAULT_SYNC_SNAPSHOT });
    this.notifySubscribers(null);
  }

  private readLocalEnvelope(uid: string): CachedPrepEnvelope | null {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    try {
      const raw = localStorage.getItem(getUserStorageKey(uid));
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object') return null;

      if (parsed.version === 2 && 'data' in parsed && 'dirty' in parsed) {
        return {
          version: 2,
          data: normalizeAppState(parsed.data),
          baseRemoteUpdatedAt:
            typeof parsed.baseRemoteUpdatedAt === 'string' ? parsed.baseRemoteUpdatedAt : null,
          dirty: Boolean(parsed.dirty),
        };
      }

      // Legacy Phase 0 per-uid format (raw AppStateData without envelope)
      const normalized = normalizeAppState(parsed);
      return {
        version: 2,
        data: normalized,
        baseRemoteUpdatedAt: null,
        dirty: hasMeaningfulProgress(normalized),
      };
    } catch (e) {
      console.error('Failed reading local cache:', e);
      return null;
    }
  }

  private writeLocalEnvelope(uid: string, envelope: CachedPrepEnvelope): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      localStorage.setItem(getUserStorageKey(uid), JSON.stringify(envelope));
    } catch (err) {
      console.error('Failed writing local cache:', err);
    }
  }

  private readGuestData(): AppStateData | null {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    try {
      const raw = localStorage.getItem(LEGACY_GUEST_STORAGE_KEY);
      if (!raw) return null;
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;
      return normalizeAppState(parsed);
    } catch {
      return null;
    }
  }

  private clearGuestData(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      localStorage.removeItem(LEGACY_GUEST_STORAGE_KEY);
    } catch {
      // Ignore removal error
    }
  }

  private readConflictBackup(uid: string): ConflictBackupEnvelope | null {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    try {
      const raw = localStorage.getItem(getConflictBackupKey(uid));
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<ConflictBackupEnvelope>;
      if (!parsed || typeof parsed !== 'object' || !parsed.data) return null;
      return {
        data: normalizeAppState(parsed.data),
        savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
        baseRemoteUpdatedAt:
          typeof parsed.baseRemoteUpdatedAt === 'string' ? parsed.baseRemoteUpdatedAt : null,
      };
    } catch {
      return null;
    }
  }

  private writeConflictBackup(
    uid: string,
    data: AppStateData,
    baseRemoteUpdatedAt: string | null
  ): ConflictBackupEnvelope {
    const backup: ConflictBackupEnvelope = {
      data,
      savedAt: new Date().toISOString(),
      baseRemoteUpdatedAt,
    };
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        localStorage.setItem(getConflictBackupKey(uid), JSON.stringify(backup));
      } catch (err) {
        console.error('Failed saving conflict backup:', err);
      }
    }
    return backup;
  }

  private removeConflictBackup(uid: string): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      localStorage.removeItem(getConflictBackupKey(uid));
    } catch {
      // Ignore
    }
  }

  async setActiveUser(uid: string): Promise<void> {
    const cleaned = uid.trim();
    if (!cleaned) {
      this.clearSession();
      return;
    }
    if (cleaned === this.activeUid && this.cachedState !== null) {
      return;
    }

    this.clearTimers();
    const generation = ++this.syncGeneration;
    this.activeUid = cleaned;
    this.localRevision = 0;
    this.retryAttempt = 0;
    this.inFlightFlush = null;

    const localEnvelope = this.readLocalEnvelope(cleaned);
    const existingBackup = this.readConflictBackup(cleaned);

    this.cachedState = localEnvelope ? localEnvelope.data : getDefaultInitialState();
    this.baseRemoteUpdatedAt = localEnvelope?.baseRemoteUpdatedAt ?? null;
    this.isDirty = localEnvelope?.dirty ?? false;

    this.updateSyncSnapshot({
      status: supabase ? 'saving' : 'offline',
      error: null,
      lastSyncedAt: this.baseRemoteUpdatedAt,
      conflictBackupAvailable: Boolean(existingBackup),
      conflictBackupSavedAt: existingBackup?.savedAt ?? null,
    });
    this.notifySubscribers(this.cachedState);

    if (!supabase) {
      this.updateSyncSnapshot({ status: 'offline', error: 'Supabase client not configured' });
      return;
    }

    const { data: remoteRow, error } = await supabase
      .from('prep_progress')
      .select('data, updated_at')
      .eq('user_id', cleaned)
      .maybeSingle();

    if (generation !== this.syncGeneration || this.activeUid !== cleaned) {
      return;
    }

    if (error) {
      this.updateSyncSnapshot({
        status: 'offline',
        error: error.message,
      });
      if (this.isDirty) {
        this.scheduleBackoffRetry();
      }
      return;
    }

    if (remoteRow) {
      const remoteState = normalizeAppState(remoteRow.data);
      const remoteUpdatedAt = remoteRow.updated_at;

      if (!localEnvelope || !localEnvelope.dirty) {
        this.cachedState = remoteState;
        this.baseRemoteUpdatedAt = remoteUpdatedAt;
        this.isDirty = false;
        this.writeLocalEnvelope(cleaned, {
          version: 2,
          data: remoteState,
          baseRemoteUpdatedAt: remoteUpdatedAt,
          dirty: false,
        });
        this.updateSyncSnapshot({
          status: 'saved',
          lastSyncedAt: remoteUpdatedAt,
          error: null,
        });
        this.notifySubscribers(remoteState);
      } else if (localEnvelope.baseRemoteUpdatedAt === remoteUpdatedAt) {
        // Offline local edits sit cleanly on top of the exact remote revision -> push local
        this.cachedState = localEnvelope.data;
        this.baseRemoteUpdatedAt = remoteUpdatedAt;
        this.isDirty = true;
        await this.pushToSupabase(cleaned, generation);
      } else {
        // True conflict: remote changed elsewhere while local cache had unpushed edits.
        // Adopt remote and preserve local copy under campusconnect_prep_<uid>_conflict_backup.
        const backup = this.writeConflictBackup(
          cleaned,
          localEnvelope.data,
          localEnvelope.baseRemoteUpdatedAt
        );
        this.cachedState = remoteState;
        this.baseRemoteUpdatedAt = remoteUpdatedAt;
        this.isDirty = false;
        this.writeLocalEnvelope(cleaned, {
          version: 2,
          data: remoteState,
          baseRemoteUpdatedAt: remoteUpdatedAt,
          dirty: false,
        });
        this.updateSyncSnapshot({
          status: 'saved',
          lastSyncedAt: remoteUpdatedAt,
          error: null,
          conflictBackupAvailable: true,
          conflictBackupSavedAt: backup.savedAt,
        });
        this.notifySubscribers(remoteState);
      }
      return;
    }

    // Remote row is empty (null)
    if (localEnvelope && (localEnvelope.dirty || hasMeaningfulProgress(localEnvelope.data))) {
      this.cachedState = localEnvelope.data;
      this.isDirty = true;
      await this.pushToSupabase(cleaned, generation);
      return;
    }

    // One-time migration from legacy campusconnect_prep_guest key (only when remote row is empty)
    const guestData = this.readGuestData();
    if (guestData) {
      this.cachedState = guestData;
      this.isDirty = true;
      this.writeLocalEnvelope(cleaned, {
        version: 2,
        data: guestData,
        baseRemoteUpdatedAt: null,
        dirty: true,
      });
      this.notifySubscribers(guestData);

      const uploaded = await this.pushToSupabase(cleaned, generation);
      if (uploaded) {
        this.clearGuestData();
      }
      return;
    }

    // Clean initial state with empty remote row
    const clean = getDefaultInitialState();
    this.cachedState = clean;
    this.baseRemoteUpdatedAt = null;
    this.isDirty = false;
    this.writeLocalEnvelope(cleaned, {
      version: 2,
      data: clean,
      baseRemoteUpdatedAt: null,
      dirty: false,
    });
    this.updateSyncSnapshot({
      status: 'saved',
      lastSyncedAt: null,
      error: null,
    });
    this.notifySubscribers(clean);
  }

  private async pushToSupabase(
    targetUid: string,
    generation: number
  ): Promise<boolean> {
    if (!supabase || generation !== this.syncGeneration || this.activeUid !== targetUid) {
      return false;
    }
    if (!this.cachedState) return true;

    const revisionAtStart = this.localRevision;
    const payloadData = this.cachedState;

    this.updateSyncSnapshot({ status: 'saving', error: null });

    const { data, error } = await supabase
      .from('prep_progress')
      .upsert(
        {
          user_id: targetUid,
          data: toJsonPayload(payloadData),
        },
        { onConflict: 'user_id' }
      )
      .select('updated_at')
      .single();

    if (generation !== this.syncGeneration || this.activeUid !== targetUid) {
      return false;
    }

    if (error || !data) {
      this.updateSyncSnapshot({
        status: 'offline',
        error: error?.message || 'Unable to sync progress to cloud.',
      });
      this.scheduleBackoffRetry();
      return false;
    }

    const serverUpdatedAt = data.updated_at;
    this.baseRemoteUpdatedAt = serverUpdatedAt;
    this.retryAttempt = 0;

    if (this.localRevision === revisionAtStart) {
      this.isDirty = false;
      this.writeLocalEnvelope(targetUid, {
        version: 2,
        data: payloadData,
        baseRemoteUpdatedAt: serverUpdatedAt,
        dirty: false,
      });
      this.updateSyncSnapshot({
        status: 'saved',
        lastSyncedAt: serverUpdatedAt,
        error: null,
      });
    } else {
      // Another edit happened while this upsert was in flight; stay dirty and re-schedule
      this.writeLocalEnvelope(targetUid, {
        version: 2,
        data: this.cachedState,
        baseRemoteUpdatedAt: serverUpdatedAt,
        dirty: true,
      });
      this.scheduleDebouncedSave();
    }

    return true;
  }

  private scheduleDebouncedSave(): void {
    if (!this.activeUid) return;

    if (this.retryTimer !== null) {
      window.clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }

    if (this.debounceTimer !== null) {
      window.clearTimeout(this.debounceTimer);
    }

    this.debounceTimer = window.setTimeout(() => {
      void this.flushPending();
    }, DEBOUNCE_MS);

    if (this.maxWaitTimer === null) {
      this.maxWaitTimer = window.setTimeout(() => {
        void this.flushPending();
      }, MAX_WAIT_MS);
    }
  }

  private scheduleBackoffRetry(): void {
    if (!this.activeUid || !this.isDirty) return;
    if (this.retryTimer !== null) return;

    const delay =
      BACKOFF_DELAYS_MS[Math.min(this.retryAttempt, BACKOFF_DELAYS_MS.length - 1)];
    this.retryAttempt += 1;

    this.retryTimer = window.setTimeout(() => {
      this.retryTimer = null;
      if (this.activeUid && this.isDirty) {
        void this.flushPending();
      }
    }, delay);
  }

  async flushPending(): Promise<boolean> {
    if (!this.activeUid) return true;
    if (this.inFlightFlush) {
      return this.inFlightFlush;
    }
    if (!this.isDirty) return true;

    this.clearTimers();
    const uid = this.activeUid;
    const generation = this.syncGeneration;

    const run = this.pushToSupabase(uid, generation).finally(() => {
      if (this.inFlightFlush === run) {
        this.inFlightFlush = null;
      }
    });
    this.inFlightFlush = run;
    return run;
  }

  async restoreConflictBackup(): Promise<boolean> {
    if (!this.activeUid) return false;
    const uid = this.activeUid;
    const backup = this.readConflictBackup(uid);
    if (!backup) return false;

    this.saveState(backup.data);
    this.removeConflictBackup(uid);
    this.updateSyncSnapshot({
      conflictBackupAvailable: false,
      conflictBackupSavedAt: null,
    });
    return this.flushPending();
  }

  dismissConflictBackup(): void {
    if (!this.activeUid) return;
    this.removeConflictBackup(this.activeUid);
    this.updateSyncSnapshot({
      conflictBackupAvailable: false,
      conflictBackupSavedAt: null,
    });
  }

  private saveState(state: AppStateData): void {
    if (!this.activeUid) return;
    this.cachedState = state;
    this.isDirty = true;
    this.localRevision += 1;

    this.writeLocalEnvelope(this.activeUid, {
      version: 2,
      data: state,
      baseRemoteUpdatedAt: this.baseRemoteUpdatedAt,
      dirty: true,
    });

    this.updateSyncSnapshot({ status: 'saving', error: null });
    this.notifySubscribers(state);
    this.scheduleDebouncedSave();
  }

  private notifySubscribers(state: AppStateData | null): void {
    this.subscribers.forEach((cb) => {
      try {
        cb(state);
      } catch (e) {
        console.error('Subscriber callback error:', e);
      }
    });
  }

  async getAll(): Promise<AppStateData | null> {
    return this.cachedState;
  }

  private getRequiredState(): AppStateData | null {
    if (!this.activeUid) return null;
    if (!this.cachedState) {
      this.cachedState = getDefaultInitialState();
    }
    return this.cachedState;
  }

  private withAppendedLog(
    state: AppStateData,
    logInput: NewDailyLogInput | null,
    activityDelta = 0
  ): { dailyLogs: DailyLogEntry[]; activityLogs: Record<string, number> } {
    const currentLogs = state.dailyLogs || [];
    const nextActivity = { ...state.activityLogs };

    if (!logInput) {
      return { dailyLogs: currentLogs, activityLogs: nextActivity };
    }

    if (isDuplicateRecentLog(currentLogs, logInput)) {
      return { dailyLogs: currentLogs, activityLogs: nextActivity };
    }

    const entry = buildDailyLogEntry(logInput);
    const nextLogs = [entry, ...currentLogs];

    if (activityDelta > 0) {
      nextActivity[entry.date] = (nextActivity[entry.date] || 0) + activityDelta;
    }

    return { dailyLogs: nextLogs, activityLogs: nextActivity };
  }

  async addDailyLog(input: NewDailyLogInput): Promise<DailyLogEntry | null> {
    const state = this.getRequiredState();
    if (!state) return null;
    const currentLogs = state.dailyLogs || [];
    if (isDuplicateRecentLog(currentLogs, input)) {
      return null;
    }

    const entry = buildDailyLogEntry(input);
    const nextLogs = [entry, ...currentLogs];
    const nextActivity = { ...state.activityLogs };
    if (input.incrementActivity !== false) {
      nextActivity[entry.date] = (nextActivity[entry.date] || 0) + 1;
    }

    this.saveState({
      ...state,
      dailyLogs: nextLogs,
      activityLogs: nextActivity,
    });
    return entry;
  }

  async deleteDailyLog(id: string): Promise<void> {
    const state = this.getRequiredState();
    if (!state) return;
    const nextLogs = (state.dailyLogs || []).filter((l) => l.id !== id);
    this.saveState({
      ...state,
      dailyLogs: nextLogs,
    });
  }

  async updateItem(itemId: string, status: ItemStatus, notes?: string): Promise<void> {
    const state = this.getRequiredState();
    if (!state) return;
    const existing = state.dsaItems[itemId] || { status: 'pending' as ItemStatus };
    const nowDate = new Date();
    const now = nowDate.toISOString();
    const today = getLocalDateString(nowDate);

    let startedAt = existing.startedAt;
    let completedAt = existing.completedAt;

    if (status === 'in_progress') {
      if (!startedAt) startedAt = now;
      completedAt = undefined;
    } else if (status === 'completed') {
      if (!startedAt) startedAt = now;
      completedAt = now;
    } else if (status === 'pending') {
      startedAt = undefined;
      completedAt = undefined;
    }

    const updated = {
      ...existing,
      status,
      notes: notes !== undefined ? notes : existing.notes,
      startedAt,
      completedAt,
    };

    const nextDsaItems = {
      ...state.dsaItems,
      [itemId]: updated,
    };

    const meta = DSA_ITEM_META_MAP[itemId];
    let logInput: NewDailyLogInput | null = null;
    let activityDelta = 0;

    if (status === 'completed' && existing.status !== 'completed') {
      activityDelta = 1;
      logInput = {
        area: 'DSA',
        type: meta?.isTheory ? 'video_watched' : 'dsa_solved',
        action: meta?.isTheory ? 'Completed DSA Topic' : 'Solved DSA Problem',
        title: meta?.title || itemId,
        subtitle: meta ? `${meta.sectionTitle} • ${meta.subsectionTitle}` : undefined,
        link: meta?.practice || meta?.video || meta?.article,
        notes: updated.notes,
      };
    } else if (status === 'in_progress' && existing.status === 'pending') {
      logInput = {
        area: 'DSA',
        type: 'dsa_started',
        action: 'Started DSA Topic',
        title: meta?.title || itemId,
        subtitle: meta ? `${meta.sectionTitle} • ${meta.subsectionTitle}` : undefined,
        link: meta?.practice || meta?.video || meta?.article,
      };
    } else if (notes !== undefined && notes.trim() && notes !== existing.notes) {
      logInput = {
        area: 'DSA',
        type: 'other',
        action: 'Updated DSA Note',
        title: meta?.title || itemId,
        subtitle: meta ? `${meta.sectionTitle} • ${meta.subsectionTitle}` : undefined,
        notes: notes.trim(),
      };
    }

    const { dailyLogs, activityLogs } = this.withAppendedLog(state, logInput, activityDelta);
    if (activityDelta > 0 && !logInput) {
      activityLogs[today] = (activityLogs[today] || 0) + activityDelta;
    }

    this.saveState({
      ...state,
      dsaItems: nextDsaItems,
      activityLogs,
      dailyLogs,
    });
  }

  async updateMilestoneConcept(milestoneId: string, conceptId: string, done: boolean): Promise<void> {
    const state = this.getRequiredState();
    if (!state) return;
    const milestone = state.milestones[milestoneId];
    if (!milestone) return;

    const nowIso = new Date().toISOString();
    const targetConcept = milestone.concepts.find((c) => c.id === conceptId);
    const nextConcepts = milestone.concepts.map((c) =>
      c.id === conceptId ? { ...c, done, completedAt: done ? nowIso : undefined } : c
    );

    const area: ActivityArea = milestone.areaId === 'development' ? 'Development' : 'AI & Tools';
    const logInput: NewDailyLogInput | null =
      done && targetConcept && !targetConcept.done
        ? {
            area,
            type: 'concept_completed',
            action: `Completed ${area} Topic`,
            title: targetConcept.label,
            subtitle: `Milestone ${milestone.order}: ${milestone.title}`,
          }
        : null;

    const { dailyLogs, activityLogs } = this.withAppendedLog(state, logInput, done ? 1 : 0);

    this.saveState({
      ...state,
      milestones: {
        ...state.milestones,
        [milestoneId]: {
          ...milestone,
          concepts: nextConcepts,
        },
      },
      activityLogs,
      dailyLogs,
    });
  }

  async updateMilestoneProof(
    milestoneId: string,
    proofUpdate: { done: boolean; repoUrl?: string; liveUrl?: string }
  ): Promise<void> {
    const state = this.getRequiredState();
    if (!state) return;
    const milestone = state.milestones[milestoneId];
    if (!milestone) return;

    const nowIso = new Date().toISOString();
    const newlyDone = proofUpdate.done && !milestone.proof.done;
    const area: ActivityArea = milestone.areaId === 'development' ? 'Development' : 'AI & Tools';
    const logInput: NewDailyLogInput | null = newlyDone
      ? {
          area,
          type: 'proof_completed',
          action: `Verified ${area} Proof`,
          title: `M${milestone.order}: ${milestone.title}`,
          subtitle: milestone.proof.description,
          link:
            proofUpdate.liveUrl ||
            proofUpdate.repoUrl ||
            milestone.proof.liveUrl ||
            milestone.proof.repoUrl,
        }
      : null;

    const { dailyLogs, activityLogs } = this.withAppendedLog(state, logInput, newlyDone ? 2 : 0);

    this.saveState({
      ...state,
      milestones: {
        ...state.milestones,
        [milestoneId]: {
          ...milestone,
          proof: {
            ...milestone.proof,
            ...proofUpdate,
            completedAt: proofUpdate.done ? milestone.proof.completedAt || nowIso : undefined,
          },
        },
      },
      activityLogs,
      dailyLogs,
    });
  }

  async updateCsTopic(topicId: string, completed: boolean, notes?: string): Promise<void> {
    const state = this.getRequiredState();
    if (!state) return;
    const today = getLocalDateString();
    const targetTopic = state.csFundTopics.find((t) => t.id === topicId);
    const nextTopics = state.csFundTopics.map((t) => {
      if (t.id === topicId) {
        return {
          ...t,
          completed,
          notes: notes !== undefined ? notes : t.notes,
          completedAt: completed ? t.completedAt || today : undefined,
        };
      }
      return t;
    });

    const newlyDone = completed && targetTopic && !targetTopic.completed;
    const logInput: NewDailyLogInput | null = newlyDone
      ? {
          area: 'CS Fundamentals',
          type: 'cs_topic_completed',
          action: 'Completed CS Fundamentals Topic',
          title: targetTopic.title,
          subtitle: targetTopic.category,
          notes: notes !== undefined ? notes : targetTopic.notes,
        }
      : null;

    const { dailyLogs, activityLogs } = this.withAppendedLog(state, logInput, newlyDone ? 1 : 0);

    this.saveState({
      ...state,
      csFundTopics: nextTopics,
      activityLogs,
      dailyLogs,
    });
  }

  async addProject(project: Omit<ProjectItem, 'id'>): Promise<ProjectItem> {
    const state = this.getRequiredState();
    const newProject: ProjectItem = {
      ...project,
      id: `proj-${Date.now()}`,
    };
    if (!state) return newProject;

    const { dailyLogs, activityLogs } = this.withAppendedLog(
      state,
      {
        area: 'Projects',
        type: 'project_updated',
        action: 'Added Flagship Project',
        title: newProject.name,
        subtitle: newProject.stack.join(', '),
        link: newProject.link || newProject.repoUrl,
      },
      1
    );
    this.saveState({
      ...state,
      projects: [newProject, ...state.projects],
      activityLogs,
      dailyLogs,
    });
    return newProject;
  }

  async updateProject(id: string, updates: Partial<ProjectItem>): Promise<void> {
    const state = this.getRequiredState();
    if (!state) return;
    const existing = state.projects.find((p) => p.id === id);
    const newlyShipped = updates.status === 'Completed' && existing?.status !== 'Completed';
    const { dailyLogs, activityLogs } = this.withAppendedLog(
      state,
      newlyShipped && existing
        ? {
            area: 'Projects',
            type: 'project_updated',
            action: 'Shipped Project',
            title: updates.name || existing.name,
            subtitle: (updates.stack || existing.stack).join(', '),
            link: updates.link || updates.repoUrl || existing.link || existing.repoUrl,
          }
        : null,
      newlyShipped ? 2 : 0
    );
    this.saveState({
      ...state,
      projects: state.projects.map((p) => (p.id === id ? { ...p, ...updates } : p)),
      activityLogs,
      dailyLogs,
    });
  }

  async deleteProject(id: string): Promise<void> {
    const state = this.getRequiredState();
    if (!state) return;
    this.saveState({
      ...state,
      projects: state.projects.filter((p) => p.id !== id),
    });
  }

  async addApplication(app: Omit<JobApplication, 'id'>): Promise<JobApplication> {
    const state = this.getRequiredState();
    const newApp: JobApplication = {
      ...app,
      id: `app-${Date.now()}`,
    };
    if (!state) return newApp;

    const { dailyLogs, activityLogs } = this.withAppendedLog(
      state,
      {
        area: 'Internships',
        type: 'other',
        action: `Logged Application (${newApp.status})`,
        title: `${newApp.company} — ${newApp.role}`,
        subtitle: newApp.location || undefined,
        notes: newApp.notes,
      },
      1
    );
    this.saveState({
      ...state,
      applications: [newApp, ...state.applications],
      activityLogs,
      dailyLogs,
    });
    return newApp;
  }

  async updateApplication(id: string, updates: Partial<JobApplication>): Promise<void> {
    const state = this.getRequiredState();
    if (!state) return;
    const existing = state.applications.find((a) => a.id === id);
    const statusChanged = updates.status && existing && updates.status !== existing.status;
    const { dailyLogs, activityLogs } = this.withAppendedLog(
      state,
      statusChanged
        ? {
            area: 'Internships',
            type: 'other',
            action: `Application Status → ${updates.status}`,
            title: `${existing.company} — ${existing.role}`,
          }
        : null,
      0
    );
    this.saveState({
      ...state,
      applications: state.applications.map((a) => (a.id === id ? { ...a, ...updates } : a)),
      activityLogs,
      dailyLogs,
    });
  }

  async deleteApplication(id: string): Promise<void> {
    const state = this.getRequiredState();
    if (!state) return;
    this.saveState({
      ...state,
      applications: state.applications.filter((a) => a.id !== id),
    });
  }

  async recordActivity(date?: string, countIncrement = 1): Promise<void> {
    const state = this.getRequiredState();
    if (!state) return;
    const day = date || getLocalDateString();
    const current = state.activityLogs[day] || 0;
    this.saveState({
      ...state,
      activityLogs: {
        ...state.activityLogs,
        [day]: current + countIncrement,
      },
    });
  }

  async addStudySession(session: Omit<StudySession, 'id' | 'createdAt'>): Promise<StudySession> {
    const state = this.getRequiredState();
    const newSession: StudySession = {
      ...session,
      id: `study-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      createdAt: new Date().toISOString(),
    };
    if (!state) return newSession;

    const currentSessions = state.studySessions || [];
    const nextSessions = [newSession, ...currentSessions];

    const { dailyLogs, activityLogs } = this.withAppendedLog(
      state,
      {
        area: 'Study Timer',
        type: 'study_session',
        action: `Studied ${session.category} (${session.minutes}m)`,
        title: session.note || `${session.category} Focus Session`,
        subtitle: `${session.minutes} minutes logged`,
        date: session.date,
      },
      1
    );

    this.saveState({
      ...state,
      studySessions: nextSessions,
      activityLogs,
      dailyLogs,
    });
    return newSession;
  }

  async deleteStudySession(id: string): Promise<void> {
    const state = this.getRequiredState();
    if (!state) return;
    const currentSessions = state.studySessions || [];
    const nextSessions = currentSessions.filter((s) => s.id !== id);
    this.saveState({
      ...state,
      studySessions: nextSessions,
    });
  }

  async exportData(): Promise<string> {
    return JSON.stringify(this.cachedState ?? getDefaultInitialState(), null, 2);
  }

  async importData(jsonString: string): Promise<boolean> {
    if (!this.activeUid) return false;
    try {
      const parsed: unknown = JSON.parse(jsonString);
      if (typeof parsed !== 'object' || !parsed) return false;
      const nextState = normalizeAppState(parsed);
      this.saveState(nextState);
      await this.flushPending();
      return true;
    } catch {
      return false;
    }
  }

  async resetAll(): Promise<void> {
    if (!this.activeUid) return;
    const fresh = getDefaultInitialState();
    this.saveState(fresh);
    await this.flushPending();
  }

  async setTheme(theme: 'light' | 'dark'): Promise<void> {
    const state = this.getRequiredState();
    if (!state) return;
    this.saveState({
      ...state,
      theme,
    });
  }

  subscribe(callback: (data: AppStateData | null) => void): () => void {
    this.subscribers.add(callback);
    callback(this.cachedState);
    return () => {
      this.subscribers.delete(callback);
    };
  }
}

// Singleton repository instance
export const progressRepo: ProgressRepo = new SupabaseProgressRepo();
