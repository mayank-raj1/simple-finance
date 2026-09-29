import {
  GoogleAuthProvider,
  deleteUser,
  signInWithPopup,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  reauthenticateWithPopup,
  User,
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc } from "@/lib/firebase/firestore";
import { auth, db } from "./config";
import { seedDefaultCategories } from "../services/categoryService";
import { DEMO_DISABLED_MESSAGE, isDemoMode } from "@/lib/demo/config";

const googleProvider = new GoogleAuthProvider();
const BENIGN_POPUP_AUTH_ERROR_CODES = new Set([
  "auth/cancelled-popup-request",
  "auth/popup-closed-by-user",
]);

export function isBenignPopupAuthError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof (error as { code?: unknown }).code === "string" &&
    BENIGN_POPUP_AUTH_ERROR_CODES.has((error as { code: string }).code)
  );
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth(), googleProvider);
  const user = result.user;

  // Create or update user document
  const userRef = doc(db(), "users", user.uid);
  const userSnap = await getDoc(userRef);

  if (!userSnap.exists()) {
    // New user - create document
    await setDoc(userRef, {
      email: user.email,
      displayName: user.displayName,
      photoURL: user.photoURL,
      currency: "USD",
      dateFormat: "MM/dd/yyyy",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      onboardedAt: null,
    });

    // Seed default categories for new user
    await seedDefaultCategories(user.uid);
  } else {
    // Existing user - update last login
    await setDoc(
      userRef,
      {
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }

  return user;
}

export async function signOut(): Promise<void> {
  await firebaseSignOut(auth());
}

export async function deleteCurrentAccount(): Promise<void> {
  if (isDemoMode) {
    throw new Error(DEMO_DISABLED_MESSAGE);
  }

  const currentUser = auth().currentUser;

  if (!currentUser) {
    throw new Error("Not authenticated");
  }

  // Reauthenticate first so we do not delete Firestore data and then fail auth deletion
  // due to a stale session requiring recent login.
  await reauthenticateWithPopup(currentUser, googleProvider);
  const idToken = await currentUser.getIdToken(true);

  const response = await fetch("/api/account/delete", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
    },
  });

  if (!response.ok) {
    let message = "Failed to delete account.";
    try {
      const body = (await response.json()) as { error?: string };
      if (body?.error) {
        message = body.error;
      }
    } catch {
      // Ignore JSON parse failures and use generic error.
    }
    throw new Error(message);
  }

  // The user is deleted on the server (Admin SDK), but explicitly clearing local auth state
  // avoids stale UI if the auth observer lags.
  try {
    await deleteUser(currentUser);
  } catch {
    await firebaseSignOut(auth());
  }
}

export function onAuthChange(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth(), callback);
}

export { type User };
