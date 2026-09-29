"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import { User } from "firebase/auth";
import { doc, getDoc, onSnapshot } from "@/lib/firebase/firestore";
import {
  isBenignPopupAuthError,
  onAuthChange,
  signInWithGoogle,
  signOut,
} from "@/lib/firebase/auth";
import { db as getDb } from "@/lib/firebase/config";
import { UserProfile } from "@/lib/types/user";
import { DEMO_USER_ID, isDemoMode } from "@/lib/demo/config";
import {
  endDemoSession,
  isDemoSessionActive,
  startDemoSession,
  subscribeToDemoSession,
} from "@/lib/demo/demoStore";
import { getDemoUser } from "@/lib/demo/demoUser";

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
    if (isDemoMode) {
      // Demo deployments: "signed in" once the visitor starts the demo; profile is live from the fake store.
      let unsubscribeProfile: (() => void) | null = null;

      const applySession = (active: boolean) => {
        unsubscribeProfile?.();
        unsubscribeProfile = null;

        if (!active) {
          setUser(null);
          setUserProfile(null);
          setLoading(false);
          return;
        }

        setUser(getDemoUser());
        unsubscribeProfile = onSnapshot(doc(getDb(), "users", DEMO_USER_ID), (snapshot) => {
          setUserProfile(
            snapshot.exists() ? ({ id: snapshot.id, ...snapshot.data() } as UserProfile) : null
          );
          setLoading(false);
        });
      };

      applySession(isDemoSessionActive());
      const unsubscribeSession = subscribeToDemoSession(applySession);

      return () => {
        unsubscribeSession();
        unsubscribeProfile?.();
      };
    }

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
    if (isDemoMode) {
      startDemoSession();
      return;
    }

    try {
      await signInWithGoogle();
      // Profile will be updated by the onAuthChange listener
    } catch (error) {
      if (!isBenignPopupAuthError(error)) {
        console.error("Sign in error:", error);
      }
      throw error;
    }
  };

  const logOut = async () => {
    if (isDemoMode) {
      endDemoSession();
      return;
    }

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
