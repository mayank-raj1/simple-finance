import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  User,
} from "firebase/auth";
import { doc, setDoc, getDoc, serverTimestamp } from "firebase/firestore";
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

export function onAuthChange(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth(), callback);
}

export { type User };
