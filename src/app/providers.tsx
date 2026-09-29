"use client";

import { ReactNode, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";
import { AuthProvider } from "@/contexts/AuthContext";
import { useAuth } from "@/contexts/AuthContext";
import { PushNotificationProvider } from "@/components/notifications/PushNotificationProvider";
import { Toaster } from "@/components/ui/sonner";
import { isDemoMode } from "@/lib/demo/config";
import {
  getAppVersion,
  setFirebaseAnalyticsUserId,
  trackFirebaseEvent,
} from "@/lib/firebase/analytics";

// Loaded lazily so non-demo deployments never download the tour (driver.js).
const DemoTour = dynamic(
  () => import("@/components/demo/DemoTour").then((module) => module.DemoTour),
  { ssr: false }
);

export function Providers({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <PushNotificationProvider>
        <FirebaseAnalyticsReporter />
        {children}
        {isDemoMode ? <DemoTour /> : null}
        <Toaster richColors position="top-right" />
      </PushNotificationProvider>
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
