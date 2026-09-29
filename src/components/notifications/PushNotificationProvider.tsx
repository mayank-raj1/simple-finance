"use client";

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useAuth } from "@/contexts/AuthContext";
import { isDemoMode } from "@/lib/demo/config";
import {
  getVapidPublicKeyRequest,
  subscribePushNotificationsRequest,
  unsubscribePushNotificationsRequest,
} from "@/lib/services/pushNotificationClientService";
import type {
  NotificationPermissionState,
  PushSubscriptionPayload,
} from "@/lib/types/notifications";

interface PushNotificationContextValue {
  state: NotificationPermissionState;
  endpoint: string | null;
  error: string | null;
  isLoading: boolean;
  isSupported: boolean;
  enable: () => Promise<void>;
  disable: () => Promise<void>;
  refresh: () => Promise<void>;
}

interface PushNotificationSnapshot {
  state: NotificationPermissionState;
  endpoint: string | null;
  error: string | null;
  isLoading: boolean;
}

const PushNotificationContext = createContext<PushNotificationContextValue | null>(null);

function browserSupportsPush(): boolean {
  // Push is a server-backed feature; demo deployments report it as unsupported.
  return (
    !isDemoMode &&
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

function getNotificationState(
  isSupported: boolean,
  subscription: PushSubscription | null
): NotificationPermissionState {
  if (!isSupported) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  if (Notification.permission === "default") return "default";
  if (subscription) return "subscribed";

  return "unsubscribed";
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = `${base64String}${padding}`.replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(new ArrayBuffer(rawData.length));

  for (let index = 0; index < rawData.length; index += 1) {
    outputArray[index] = rawData.charCodeAt(index);
  }

  return outputArray;
}

function getDeviceLabel(): string {
  const navigatorWithUserAgentData = navigator as Navigator & {
    userAgentData?: { platform?: string };
  };
  const platform =
    navigatorWithUserAgentData.userAgentData?.platform || navigator.platform || "Browser";
  return `${platform} web push`;
}

function createPushSubscriptionPayload(subscription: PushSubscription): PushSubscriptionPayload {
  const subscriptionJson = subscription.toJSON();
  const endpoint = subscriptionJson.endpoint;
  const keys = subscriptionJson.keys;

  if (!endpoint || !keys?.p256dh || !keys.auth) {
    throw new Error("Browser returned an incomplete push subscription.");
  }

  return {
    endpoint,
    expirationTime: subscriptionJson.expirationTime ?? null,
    keys: {
      p256dh: keys.p256dh,
      auth: keys.auth,
    },
    userAgent: navigator.userAgent,
    deviceLabel: getDeviceLabel(),
  };
}

async function registerServiceWorker(): Promise<ServiceWorkerRegistration> {
  const registration = await navigator.serviceWorker.register("/sw.js");
  return navigator.serviceWorker.ready.then(() => registration);
}

export function PushNotificationProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [snapshot, setSnapshot] = useState<PushNotificationSnapshot>(() => ({
    state: browserSupportsPush() ? "default" : "unsupported",
    endpoint: null,
    error: null,
    isLoading: true,
  }));

  const syncBrowserState = useCallback(
    async (options: { persistExistingSubscription: boolean }) => {
      if (!browserSupportsPush()) {
        setSnapshot({
          state: "unsupported",
          endpoint: null,
          error: null,
          isLoading: false,
        });
        return;
      }

      try {
        const registration = await registerServiceWorker();
        const subscription = await registration.pushManager.getSubscription();

        if (subscription && user && options.persistExistingSubscription) {
          await subscribePushNotificationsRequest(createPushSubscriptionPayload(subscription));
        }

        setSnapshot({
          state: getNotificationState(true, subscription),
          endpoint: subscription?.endpoint ?? null,
          error: null,
          isLoading: false,
        });
      } catch (error) {
        setSnapshot({
          state: "default",
          endpoint: null,
          error:
            error instanceof Error
              ? error.message
              : "Failed to initialize push notifications.",
          isLoading: false,
        });
      }
    },
    [user]
  );

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      setSnapshot((current) => ({ ...current, isLoading: true }));
      await syncBrowserState({ persistExistingSubscription: Boolean(user) });

      if (cancelled) {
        return;
      }
    };

    void run();

    return () => {
      cancelled = true;
    };
  }, [syncBrowserState, user]);

  const enable = useCallback(async () => {
    if (!user) {
      throw new Error("Sign in before enabling push notifications.");
    }
    if (!browserSupportsPush()) {
      setSnapshot((current) => ({ ...current, state: "unsupported", isLoading: false }));
      throw new Error("This browser does not support web push notifications.");
    }

    setSnapshot((current) => ({ ...current, isLoading: true, error: null }));

    try {
      const permission =
        Notification.permission === "default"
          ? await Notification.requestPermission()
          : Notification.permission;

      if (permission !== "granted") {
        const nextState = permission === "denied" ? "denied" : "default";
        setSnapshot((current) => ({
          ...current,
          state: nextState,
          endpoint: null,
          isLoading: false,
        }));
        return;
      }

      const [publicKey, registration] = await Promise.all([
        getVapidPublicKeyRequest(),
        registerServiceWorker(),
      ]);
      const existingSubscription = await registration.pushManager.getSubscription();
      const subscription =
        existingSubscription ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        }));

      await subscribePushNotificationsRequest(createPushSubscriptionPayload(subscription));

      setSnapshot({
        state: "subscribed",
        endpoint: subscription.endpoint,
        error: null,
        isLoading: false,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to enable push notifications.";
      setSnapshot((current) => ({ ...current, error: message, isLoading: false }));
      throw new Error(message);
    }
  }, [user]);

  const disable = useCallback(async () => {
    if (!browserSupportsPush()) {
      setSnapshot({
        state: "unsupported",
        endpoint: null,
        error: null,
        isLoading: false,
      });
      return;
    }

    setSnapshot((current) => ({ ...current, isLoading: true, error: null }));

    try {
      const registration = await registerServiceWorker();
      const subscription = await registration.pushManager.getSubscription();

      if (subscription) {
        await unsubscribePushNotificationsRequest(subscription.endpoint);
        await subscription.unsubscribe();
      }

      setSnapshot({
        state: getNotificationState(true, null),
        endpoint: null,
        error: null,
        isLoading: false,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to disable push notifications.";
      setSnapshot((current) => ({ ...current, error: message, isLoading: false }));
      throw new Error(message);
    }
  }, []);

  const value = useMemo<PushNotificationContextValue>(
    () => ({
      ...snapshot,
      isSupported: snapshot.state !== "unsupported",
      enable,
      disable,
      refresh: () => syncBrowserState({ persistExistingSubscription: Boolean(user) }),
    }),
    [disable, enable, snapshot, syncBrowserState, user]
  );

  return (
    <PushNotificationContext.Provider value={value}>
      {children}
    </PushNotificationContext.Provider>
  );
}

export function usePushNotifications(): PushNotificationContextValue {
  const context = useContext(PushNotificationContext);
  if (!context) {
    throw new Error("usePushNotifications must be used within PushNotificationProvider.");
  }

  return context;
}
