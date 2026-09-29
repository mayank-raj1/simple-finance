import { fetchWithFirebaseAuth } from "@/lib/services/firebaseAuthenticatedApiClient";
import type { PushSubscriptionPayload } from "@/lib/types/notifications";

async function parseJsonResponse<T>(response: Response, fallbackMessage: string): Promise<T> {
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as
      | { error?: string; details?: unknown }
      | null;
    throw new Error(payload?.error || fallbackMessage);
  }

  return (await response.json()) as T;
}

export async function getVapidPublicKeyRequest(): Promise<string> {
  const response = await fetch("/api/notifications/vapid-public-key", {
    method: "GET",
  });
  const payload = await parseJsonResponse<{ publicKey: string }>(
    response,
    "Failed to load notification public key."
  );

  return payload.publicKey;
}

export async function subscribePushNotificationsRequest(
  subscription: PushSubscriptionPayload
): Promise<{ success: true; subscriptionId: string }> {
  const response = await fetchWithFirebaseAuth("/api/notifications/subscribe", {
    method: "POST",
    body: JSON.stringify(subscription),
  });

  return parseJsonResponse<{ success: true; subscriptionId: string }>(
    response,
    "Failed to save push subscription."
  );
}

export async function unsubscribePushNotificationsRequest(
  endpoint: string
): Promise<{ success: true }> {
  const response = await fetchWithFirebaseAuth("/api/notifications/unsubscribe", {
    method: "POST",
    body: JSON.stringify({ endpoint }),
  });

  return parseJsonResponse<{ success: true }>(response, "Failed to disable push notifications.");
}
