import {
  Analytics,
  getAnalytics,
  isSupported,
  logEvent,
  setUserId,
} from "firebase/analytics";
import getApp from "./config";
import { APP_VERSION } from "@/lib/appInfo";
import { isDemoMode } from "@/lib/demo/config";

type FirebaseAnalyticsEventParams = Record<
  string,
  string | number | boolean | null | undefined
>;

let analyticsPromise: Promise<Analytics | null> | null = null;

function canUseAnalytics(): boolean {
  return (
    typeof window !== "undefined" &&
    !isDemoMode &&
    Boolean(process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID)
  );
}

export function getAppVersion(): string {
  return APP_VERSION;
}

export async function getFirebaseAnalytics(): Promise<Analytics | null> {
  if (!canUseAnalytics()) {
    return null;
  }

  analyticsPromise ??= isSupported()
    .then((supported) => {
      if (!supported) {
        console.warn("Firebase Analytics is not supported in this browser.");
        return null;
      }

      return getAnalytics(getApp());
    })
    .catch((error) => {
      console.warn("Firebase Analytics failed to initialize.", error);
      return null;
    });

  return analyticsPromise;
}

export async function trackFirebaseEvent(
  eventName: string,
  params: FirebaseAnalyticsEventParams = {}
): Promise<boolean> {
  const analytics = await getFirebaseAnalytics();

  if (!analytics) {
    return false;
  }

  try {
    logEvent(analytics, eventName, {
      ...params,
      app_version: APP_VERSION,
    });
    return true;
  } catch (error) {
    console.warn(`Firebase Analytics failed to log event "${eventName}".`, error);
    return false;
  }
}

export async function setFirebaseAnalyticsUserId(userId: string | null): Promise<boolean> {
  const analytics = await getFirebaseAnalytics();

  if (!analytics) {
    return false;
  }

  try {
    setUserId(analytics, userId);
    return true;
  } catch (error) {
    console.warn("Firebase Analytics failed to set the user id.", error);
    return false;
  }
}
