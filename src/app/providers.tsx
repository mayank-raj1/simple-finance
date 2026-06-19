"use client";

import { ReactNode, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { AuthProvider } from "@/contexts/AuthContext";
import { useAuth } from "@/contexts/AuthContext";
import { Toaster } from "@/components/ui/sonner";
import {
  getAppVersion,
  setFirebaseAnalyticsUserId,
  trackFirebaseEvent,
} from "@/lib/firebase/analytics";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <FirebaseAnalyticsReporter />
      {children}
      <Toaster richColors position="top-right" />
    </AuthProvider>
  );
}

function FirebaseAnalyticsReporter() {
  const pathname = usePathname();
  const { user } = useAuth();
  const appLoadedTrackedRef = useRef(false);

  useEffect(() => {
    void setFirebaseAnalyticsUserId(user?.uid ?? null);
  }, [user?.uid]);

  useEffect(() => {
    if (!appLoadedTrackedRef.current) {
      appLoadedTrackedRef.current = true;
      void trackFirebaseEvent("app_loaded", {
        version: getAppVersion(),
      });
    }

    void trackFirebaseEvent("page_view", {
      page_path: pathname,
      version: getAppVersion(),
    });
  }, [pathname]);

  return null;
}
