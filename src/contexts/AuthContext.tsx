"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import { User } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { onAuthChange, signInWithGoogle, signOut } from "@/lib/firebase/auth";
import { db as getDb } from "@/lib/firebase/config";
import { UserProfile } from "@/lib/types/user";

interface AuthContextType {
  user: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
  signIn: () => Promise<void>;
  logOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  userProfile: null,
  loading: true,
  signIn: async () => {},
  logOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    console.log("AuthProvider: Mounting");
    const unsubscribe = onAuthChange(async (authUser) => {
      console.log("AuthProvider: Auth changed", authUser ? "User found" : "No user");
      setUser(authUser);

      if (authUser) {
        // Fetch user profile from Firestore
        const userRef = doc(getDb(), "users", authUser.uid);
        const userSnap = await getDoc(userRef);

        if (userSnap.exists()) {
          setUserProfile({
            id: userSnap.id,
            ...userSnap.data(),
          } as UserProfile);
        }
      } else {
        setUserProfile(null);
      }

      setLoading(false);
      console.log("AuthProvider: Loading set to false");
    });

    return () => {
        console.log("AuthProvider: Unmounting");
        unsubscribe();
    }
  }, []);

  const signIn = async () => {
    try {
      const authUser = await signInWithGoogle();
      // Profile will be updated by the onAuthChange listener
    } catch (error) {
      console.error("Sign in error:", error);
      throw error;
    }
  };

  const logOut = async () => {
    try {
      await signOut();
      setUser(null);
      setUserProfile(null);
    } catch (error) {
      console.error("Sign out error:", error);
      throw error;
    }
  };

  return (
    <AuthContext.Provider value={{ user, userProfile, loading, signIn, logOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
