/**
 * Demo session + data lifecycle.
 *
 * - Data lives in a `FakeStore`, persisted to sessionStorage (survives refresh, resets per tab).
 * - A "session" flag records that the visitor clicked "Start demo" (replaces Google sign-in).
 */
import { DEMO_STORAGE_KEYS, DEMO_USER_ID } from "./config";
import { FakeFirestore, FakeStore, type SerializedFakeStore } from "./fakeFirestore";
import { seedDemoStore } from "./seedData";
import { resetDemoTourState } from "./tourState";

const STORE_FORMAT_VERSION = 1;

let firestore: FakeFirestore | null = null;
let persistTimer: ReturnType<typeof setTimeout> | null = null;

function getSessionStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function persistNow(): void {
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  const storage = getSessionStorage();
  if (!storage || !firestore) return;
  try {
    storage.setItem(
      DEMO_STORAGE_KEYS.store,
      JSON.stringify({ version: STORE_FORMAT_VERSION, savedAt: Date.now(), data: firestore.store.serialize() })
    );
  } catch (error) {
    // Quota errors are non-fatal: the demo keeps working in memory.
    console.warn("Demo mode: could not persist demo data", error);
  }
}

function schedulePersist(): void {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(persistNow, 150);
}

function loadPersisted(store: FakeStore): boolean {
  const storage = getSessionStorage();
  const raw = storage?.getItem(DEMO_STORAGE_KEYS.store);
  if (!raw) return false;
  try {
    const parsed = JSON.parse(raw) as { version?: number; data?: SerializedFakeStore };
    if (parsed.version !== STORE_FORMAT_VERSION || !parsed.data?.collections) return false;
    store.load(parsed.data);
    return true;
  } catch {
    return false;
  }
}

export function getDemoFirestore(): FakeFirestore {
  if (!firestore) {
    const store = new FakeStore();
    const restored = loadPersisted(store);
    if (!restored) {
      seedDemoStore(store);
    }
    firestore = new FakeFirestore(store);
    store.subscribe(schedulePersist);
    if (!restored) persistNow();

    if (typeof window !== "undefined") {
      window.addEventListener("pagehide", persistNow);
    }
  }
  return firestore;
}

/** Wipe all demo edits and re-seed fresh sample data. */
export function resetDemoData(): void {
  const db = getDemoFirestore();
  db.store.clear();
  seedDemoStore(db.store);
  persistNow();
}

// ---------------------------------------------------------------------------
// Demo "sign-in" session
// ---------------------------------------------------------------------------

type SessionListener = (active: boolean) => void;
const sessionListeners = new Set<SessionListener>();

export function isDemoSessionActive(): boolean {
  return getSessionStorage()?.getItem(DEMO_STORAGE_KEYS.session) === DEMO_USER_ID;
}

export function startDemoSession(): void {
  getSessionStorage()?.setItem(DEMO_STORAGE_KEYS.session, DEMO_USER_ID);
  sessionListeners.forEach((listener) => listener(true));
}

/** Ends the session and discards all demo data + tour progress for this tab. */
export function endDemoSession(): void {
  const storage = getSessionStorage();
  storage?.removeItem(DEMO_STORAGE_KEYS.session);
  storage?.removeItem(DEMO_STORAGE_KEYS.tour);
  resetDemoTourState();
  resetDemoData();
  sessionListeners.forEach((listener) => listener(false));
}

export function subscribeToDemoSession(listener: SessionListener): () => void {
  sessionListeners.add(listener);
  return () => {
    sessionListeners.delete(listener);
  };
}
