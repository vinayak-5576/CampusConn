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
import { getFirebaseDb } from './firebase';
import {
  doc,
  onSnapshot,
  setDoc,
  getDoc,
  Unsubscribe,
  Firestore,
  DocumentReference,
} from 'firebase/firestore';
import {
  getLocalDateString,
  getDayName,
  getDayNameFromYMD,
  getFormattedTime,
} from './dateUtils';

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
  getActiveUserId(): string;
  setActiveUser(uid: string): Promise<void>;
  getAll(): Promise<AppStateData>;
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
  subscribe(callback: (data: AppStateData) => void): () => void;
  isCloudSyncActive(): boolean;
  reconnectCloud(): void;
}

const ACTIVE_UID_STORAGE_KEY = 'campusconnect_active_uid';
const DEFAULT_UID = 'guest';
const STORAGE_KEY_PREFIX = 'campusconnect_prep_';
const FIRESTORE_USERS_COLLECTION = 'users';
const FIRESTORE_PREP_SUBCOLLECTION = 'prep_progress';
const FIRESTORE_TRACKER_DOC_ID = 'tracker';

function normalizeUid(uid?: string | null): string {
  const cleaned = (uid || '').trim();
  return cleaned || DEFAULT_UID;
}

function getUserStorageKey(uid: string): string {
  return `${STORAGE_KEY_PREFIX}${normalizeUid(uid)}`;
}

function getUserProgressDocRef(db: Firestore, uid: string): DocumentReference {
  return doc(
    db,
    FIRESTORE_USERS_COLLECTION,
    normalizeUid(uid),
    FIRESTORE_PREP_SUBCOLLECTION,
    FIRESTORE_TRACKER_DOC_ID
  );
}

function readStoredActiveUid(): string {
  if (typeof window === 'undefined' || !window.localStorage) {
    return DEFAULT_UID;
  }
  try {
    return normalizeUid(localStorage.getItem(ACTIVE_UID_STORAGE_KEY));
  } catch {
    return DEFAULT_UID;
  }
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

  // Start every student at clean 0% progress (no pre-completed items)
  const dsaItemsRecord: Record<
    string,
    { status: ItemStatus; notes?: string; startedAt?: string; completedAt?: string }
  > = {};

  return {
    dsaItems: dsaItemsRecord,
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

export class HybridProgressRepo implements ProgressRepo {
  private subscribers: Set<(data: AppStateData) => void> = new Set();
  private activeUid: string = readStoredActiveUid();
  private cachedState: AppStateData = getDefaultInitialState();
  private isCloudActive = false;
  private firestoreUnsubscribe: Unsubscribe | null = null;
  private syncGeneration = 0;

  constructor() {
    this.cachedState = this.readLocalState(this.activeUid);
    this.initFirebaseSync();
  }

  getActiveUserId(): string {
    return this.activeUid;
  }

  async setActiveUser(uid: string): Promise<void> {
    const nextUid = normalizeUid(uid);
    if (nextUid === this.activeUid) {
      return;
    }

    // Invalidate any in-flight Firestore callbacks & tear down previous user's listener
    this.syncGeneration += 1;
    if (this.firestoreUnsubscribe) {
      this.firestoreUnsubscribe();
      this.firestoreUnsubscribe = null;
    }
    this.isCloudActive = false;

    this.activeUid = nextUid;
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        localStorage.setItem(ACTIVE_UID_STORAGE_KEY, nextUid);
      } catch (err) {
        console.error('Failed persisting active user ID:', err);
      }
    }

    // Reset in-memory state cleanly before loading the target student's LocalStorage slice
    this.cachedState = getDefaultInitialState();
    this.cachedState = this.readLocalState(nextUid);
    this.notifySubscribers(this.cachedState);

    this.initFirebaseSync();
  }

  isCloudSyncActive(): boolean {
    return this.isCloudActive;
  }

  private readLocalState(uid: string = this.activeUid): AppStateData {
    const fallback = getDefaultInitialState();
    if (typeof window === 'undefined' || !window.localStorage) {
      return fallback;
    }

    const storageKey = getUserStorageKey(uid);
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) {
        localStorage.setItem(storageKey, JSON.stringify(fallback));
        return fallback;
      }
      const parsed = JSON.parse(raw);
      const state: AppStateData = {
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
      };
      return state;
    } catch (e) {
      console.error('Failed reading from LocalStorage:', e);
      return fallback;
    }
  }

  private writeLocalState(state: AppStateData, uid: string = this.activeUid): void {
    if (uid !== this.activeUid) return;
    this.cachedState = state;
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        localStorage.setItem(getUserStorageKey(uid), JSON.stringify(state));
      } catch (err) {
        console.error('Failed saving to LocalStorage:', err);
      }
    }
    this.notifySubscribers(state);
  }

  private initFirebaseSync(): void {
    const generation = ++this.syncGeneration;
    const targetUid = this.activeUid;

    if (this.firestoreUnsubscribe) {
      this.firestoreUnsubscribe();
      this.firestoreUnsubscribe = null;
    }

    const db = getFirebaseDb();
    if (!db) {
      this.isCloudActive = false;
      return;
    }

    try {
      const docRef = getUserProgressDocRef(db, targetUid);

      // Check if user doc exists; if not, initialize their isolated doc from local state
      getDoc(docRef)
        .then((snapshot) => {
          if (generation !== this.syncGeneration || targetUid !== this.activeUid) return;
          if (!snapshot.exists()) {
            void this.pushToFirestore(this.cachedState, targetUid, generation);
          }
        })
        .catch((err) => {
          if (generation !== this.syncGeneration || targetUid !== this.activeUid) return;
          console.warn('Initial Firestore read error:', err);
        });

      // Listen in real-time on this student's isolated document
      this.firestoreUnsubscribe = onSnapshot(
        docRef,
        (snapshot) => {
          if (generation !== this.syncGeneration || targetUid !== this.activeUid) return;
          if (snapshot.exists()) {
            this.isCloudActive = true;
            const remoteData = snapshot.data() as Partial<AppStateData>;
            const currentLocal = this.readLocalState(targetUid);
            const defaults = getDefaultInitialState();
            const merged: AppStateData = {
              ...defaults,
              ...currentLocal,
              ...remoteData,
              dsaItems: {
                ...currentLocal.dsaItems,
                ...(remoteData.dsaItems || {}),
              },
              milestones: {
                ...defaults.milestones,
                ...(currentLocal.milestones || {}),
                ...(remoteData.milestones || {}),
              },
              studySessions: remoteData.studySessions || currentLocal.studySessions || [],
              dailyLogs: remoteData.dailyLogs || currentLocal.dailyLogs || [],
              activityLogs: {
                ...(currentLocal.activityLogs || {}),
                ...(remoteData.activityLogs || {}),
              },
            };
            this.writeLocalState(merged, targetUid);
          } else {
            void this.pushToFirestore(this.cachedState, targetUid, generation);
          }
        },
        (err) => {
          if (generation !== this.syncGeneration || targetUid !== this.activeUid) return;
          console.warn('Firestore snapshot listener error:', err);
          this.isCloudActive = false;
        }
      );

      this.isCloudActive = true;
    } catch (err) {
      console.error('Error starting Firebase sync:', err);
      this.isCloudActive = false;
    }
  }

  reconnectCloud(): void {
    this.initFirebaseSync();
  }

  private async pushToFirestore(
    state: AppStateData,
    targetUid: string = this.activeUid,
    generation: number = this.syncGeneration,
    overwrite = false
  ): Promise<void> {
    const db = getFirebaseDb();
    if (!db) return;
    if (generation !== this.syncGeneration || targetUid !== this.activeUid) return;

    try {
      const docRef = getUserProgressDocRef(db, targetUid);
      // Remove any undefined values by serializing cleanly
      const cleanData = JSON.parse(JSON.stringify(state));
      if (overwrite) {
        await setDoc(docRef, cleanData);
      } else {
        await setDoc(docRef, cleanData, { merge: true });
      }
      if (generation === this.syncGeneration && targetUid === this.activeUid) {
        this.isCloudActive = true;
      }
    } catch (err) {
      console.warn('Failed pushing to Firestore:', err);
    }
  }

  private saveState(state: AppStateData, overwriteRemote = false): void {
    this.writeLocalState(state);
    if (this.isCloudActive) {
      void this.pushToFirestore(state, this.activeUid, this.syncGeneration, overwriteRemote);
    }
  }

  private notifySubscribers(state: AppStateData): void {
    this.subscribers.forEach((cb) => {
      try {
        cb(state);
      } catch (e) {
        console.error('Subscriber callback error:', e);
      }
    });
  }

  async getAll(): Promise<AppStateData> {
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
    const state = this.cachedState;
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
    const state = this.cachedState;
    const nextLogs = (state.dailyLogs || []).filter((l) => l.id !== id);
    this.saveState({
      ...state,
      dailyLogs: nextLogs,
    });
  }

  async updateItem(itemId: string, status: ItemStatus, notes?: string): Promise<void> {
    const state = this.cachedState;
    const existing = state.dsaItems[itemId] || { status: 'pending' };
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
    const state = this.cachedState;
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
    const state = this.cachedState;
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
          link: proofUpdate.liveUrl || proofUpdate.repoUrl || milestone.proof.liveUrl || milestone.proof.repoUrl,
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
    const state = this.cachedState;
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
    const state = this.cachedState;
    const newProject: ProjectItem = {
      ...project,
      id: `proj-${Date.now()}`,
    };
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
    const state = this.cachedState;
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
    const state = this.cachedState;
    this.saveState({
      ...state,
      projects: state.projects.filter((p) => p.id !== id),
    });
  }

  async addApplication(app: Omit<JobApplication, 'id'>): Promise<JobApplication> {
    const state = this.cachedState;
    const newApp: JobApplication = {
      ...app,
      id: `app-${Date.now()}`,
    };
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
    const state = this.cachedState;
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
    const state = this.cachedState;
    this.saveState({
      ...state,
      applications: state.applications.filter((a) => a.id !== id),
    });
  }

  async recordActivity(date?: string, countIncrement = 1): Promise<void> {
    const state = this.cachedState;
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
    const state = this.cachedState;
    const newSession: StudySession = {
      ...session,
      id: `study-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      createdAt: new Date().toISOString(),
    };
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
    const state = this.cachedState;
    const currentSessions = state.studySessions || [];
    const nextSessions = currentSessions.filter((s) => s.id !== id);
    this.saveState({
      ...state,
      studySessions: nextSessions,
    });
  }

  async exportData(): Promise<string> {
    return JSON.stringify(this.cachedState, null, 2);
  }

  async importData(jsonString: string): Promise<boolean> {
    try {
      const parsed = JSON.parse(jsonString);
      if (typeof parsed !== 'object' || !parsed) return false;
      const nextState = {
        ...getDefaultInitialState(),
        ...parsed,
        studySessions: parsed.studySessions || [],
        dailyLogs: parsed.dailyLogs || [],
      };
      this.saveState(nextState);
      return true;
    } catch {
      return false;
    }
  }

  async resetAll(): Promise<void> {
    const fresh = getDefaultInitialState();
    this.saveState(fresh, true);
  }

  async setTheme(theme: 'light' | 'dark'): Promise<void> {
    const state = this.cachedState;
    this.saveState({
      ...state,
      theme,
    });
  }

  subscribe(callback: (data: AppStateData) => void): () => void {
    this.subscribers.add(callback);
    callback(this.cachedState);
    return () => {
      this.subscribers.delete(callback);
    };
  }
}

// Singleton repository instance
export const progressRepo: ProgressRepo = new HybridProgressRepo();
