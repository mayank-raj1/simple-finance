import {
  GoogleAuthProvider,
  deleteUser,
  signInWithPopup,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  reauthenticateWithPopup,
  User,
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db } from "./config";
import { seedDefaultCategories } from "../services/categoryService";

const googleProvider = new GoogleAuthProvider();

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
