import { initializeApp, getApps, deleteApp, FirebaseApp } from 'firebase/app';
import { getFirestore, Firestore } from 'firebase/firestore';

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
  measurementId?: string;
}

const STORAGE_FIREBASE_CONFIG_KEY = 'campusconnect_firebase_config';
const CAMPUSCONNECT_APP_NAME = 'campusconnect-app';

export function getActiveFirebaseConfig(): FirebaseConfig | null {
  // 1. Check Vite Environment variables (for CampusConnect deployment)
  const envApiKey = import.meta.env.VITE_FIREBASE_API_KEY;
  const envProjectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;

  if (envApiKey && envProjectId) {
    return {
      apiKey: envApiKey,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || `${envProjectId}.firebaseapp.com`,
      projectId: envProjectId,
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || `${envProjectId}.appspot.com`,
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
      appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
      measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || undefined,
    };
  }

  // 2. Check LocalStorage fallback for CampusConnect custom config
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = localStorage.getItem(STORAGE_FIREBASE_CONFIG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.apiKey && parsed.projectId) {
          return parsed;
        }
      }
    } catch {
      // Ignore malformed config
    }
  }

  // 3. No personal fallback — stay in isolated local mode until CampusConnect Firebase is configured
  return null;
}

let firestoreInstance: Firestore | null = null;
let activeAppInstance: FirebaseApp | null = null;
let activeConfigSignature: string | null = null;

function getConfigSignature(config: FirebaseConfig): string {
  return `${config.projectId}::${config.apiKey}::${config.appId}`;
}

export function resetFirebaseConnection(): void {
  firestoreInstance = null;
  activeConfigSignature = null;
  const appToDelete = activeAppInstance;
  activeAppInstance = null;
  if (appToDelete) {
    void deleteApp(appToDelete).catch(() => {
      // Ignore cleanup errors on disconnect
    });
  }
}

export function saveUserFirebaseConfig(config: FirebaseConfig | null): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  if (!config) {
    localStorage.removeItem(STORAGE_FIREBASE_CONFIG_KEY);
  } else {
    localStorage.setItem(STORAGE_FIREBASE_CONFIG_KEY, JSON.stringify(config));
  }
  resetFirebaseConnection();
}

export function getFirebaseDb(): Firestore | null {
  const config = getActiveFirebaseConfig();
  if (!config) {
    if (firestoreInstance || activeAppInstance) {
      resetFirebaseConnection();
    }
    return null;
  }

  const nextSignature = getConfigSignature(config);
  if (firestoreInstance && activeConfigSignature === nextSignature) {
    return firestoreInstance;
  }

  if (activeAppInstance && activeConfigSignature !== nextSignature) {
    resetFirebaseConnection();
  }

  try {
    const appName = `${CAMPUSCONNECT_APP_NAME}-${config.projectId}`;
    const existing = getApps().find((a) => a.name === appName);
    const app = existing ?? initializeApp(config, appName);
    activeAppInstance = app;
    activeConfigSignature = nextSignature;
    firestoreInstance = getFirestore(app);
    return firestoreInstance;
  } catch (err) {
    console.error('Failed to initialize Firebase:', err);
    return null;
  }
}
