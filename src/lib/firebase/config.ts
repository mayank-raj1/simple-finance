import { initializeApp, getApps, FirebaseApp } from "firebase/app";
import { Auth, getAuth } from "firebase/auth";
import { Firestore, getFirestore } from "firebase/firestore";
import { isDemoMode } from "@/lib/demo/config";
import { getDemoFirestore } from "@/lib/demo/demoStore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

// Lazy initialization to avoid build-time errors
let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

function getApp(): FirebaseApp {
  if (!app) {
    if (!firebaseConfig.apiKey) {
      throw new Error(
        "Firebase configuration is missing. Please set up your .env.local file."
      );
    }
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
  }
  return app;
}

function getAuthInstance(): Auth {
  if (isDemoMode) {
    // Demo deployments never initialise Firebase; demo auth lives in AuthContext.
    throw new Error("Firebase Auth is not available in demo mode.");
  }
  if (!auth) {
    auth = getAuth(getApp());
  }
  return auth;
}

function getDbInstance(): Firestore {
  if (isDemoMode) {
    // In-browser fake Firestore seeded with demo data (see src/lib/demo).
    return getDemoFirestore() as unknown as Firestore;
  }
  if (!db) {
    db = getFirestore(getApp());
  }
  return db;
}

// Export getter functions that lazily initialize
export { getAuthInstance as auth, getDbInstance as db };
export default getApp;
