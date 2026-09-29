import "server-only";

import { createHash } from "node:crypto";
import type { PushSubscription as WebPushSubscription } from "web-push";
import webPush from "web-push";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { writeLogEvent } from "@/lib/services/server/loggingService";
import type {
  PushNotificationPayload,
  PushSubscriptionPayload,
  SendNotificationRequest,
  SendNotificationResponse,
} from "@/lib/types/notifications";

const SUBSCRIPTION_COLLECTION = "pushSubscriptions";
const DELIVERY_COLLECTION = "notificationDeliveryAttempts";
const INVALID_SUBSCRIPTION_STATUS_CODES = new Set([404, 410]);

type StoredPushSubscription = PushSubscriptionPayload & {
  endpointHash: string;
  active?: boolean;
};

type NotificationPreferences = {
  pushEnabled?: boolean;
  disabledTypes?: unknown;
};

type DeliveryStatus = "sent" | "failed" | "skipped";

function omitUndefinedValues(value: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined));
}

export function createPushSubscriptionId(endpoint: string): string {
  return createHash("sha256").update(endpoint).digest("hex");
}

export function getVapidPublicKey(): string {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!publicKey) {
    throw new Error("NEXT_PUBLIC_VAPID_PUBLIC_KEY is not configured.");
  }

  return publicKey;
}

function getVapidConfig(): {
  publicKey: string;
  privateKey: string;
  subject: string;
} {
  const publicKey = getVapidPublicKey();
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;

  if (!privateKey) {
    throw new Error("VAPID_PRIVATE_KEY is not configured.");
  }
  if (!subject) {
    throw new Error("VAPID_SUBJECT is not configured.");
  }

  return { publicKey, privateKey, subject };
}

function configureWebPush(): void {
  const { subject, publicKey, privateKey } = getVapidConfig();
  webPush.setVapidDetails(subject, publicKey, privateKey);
}

function userDoc(userId: string) {
  return adminDb().collection("users").doc(userId);
}

function subscriptionDoc(userId: string, endpoint: string) {
  return userDoc(userId).collection(SUBSCRIPTION_COLLECTION).doc(createPushSubscriptionId(endpoint));
}

export function buildPushSubscriptionRecord(
  payload: PushSubscriptionPayload,
  subscriptionId: string,
  isNew: boolean
): Record<string, unknown> {
  return omitUndefinedValues({
    ...(isNew ? { createdAt: FieldValue.serverTimestamp() } : {}),
    endpoint: payload.endpoint,
    endpointHash: subscriptionId,
    expirationTime: payload.expirationTime ?? null,
    keys: payload.keys,
    userAgent: payload.userAgent,
    deviceLabel: payload.deviceLabel,
    active: true,
    updatedAt: FieldValue.serverTimestamp(),
    lastSubscribedAt: FieldValue.serverTimestamp(),
    deactivatedAt: null,
    deactivationReason: null,
    failureCount: 0,
  });
}

export async function upsertPushSubscription(
  userId: string,
  payload: PushSubscriptionPayload
): Promise<{ subscriptionId: string }> {
  const subscriptionId = createPushSubscriptionId(payload.endpoint);
  const ref = subscriptionDoc(userId, payload.endpoint);
  const existing = await ref.get();

  await ref.set(buildPushSubscriptionRecord(payload, subscriptionId, !existing.exists), {
    merge: true,
  });

  return { subscriptionId };
}

export async function deactivatePushSubscription(
  userId: string,
  endpoint: string,
  reason: "user_unsubscribed" | "expired_or_invalid" | "send_failed"
): Promise<void> {
  await subscriptionDoc(userId, endpoint).set(
    {
      active: false,
      updatedAt: FieldValue.serverTimestamp(),
      deactivatedAt: FieldValue.serverTimestamp(),
      deactivationReason: reason,
    },
    { merge: true }
  );
}

function getWebPushStatusCode(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null || !("statusCode" in error)) {
    return undefined;
  }

  const statusCode = (error as { statusCode?: unknown }).statusCode;
  return typeof statusCode === "number" ? statusCode : undefined;
}

export function isInvalidPushSubscriptionError(error: unknown): boolean {
  const statusCode = getWebPushStatusCode(error);
  return Boolean(statusCode && INVALID_SUBSCRIPTION_STATUS_CODES.has(statusCode));
}

function getErrorMessage(error: unknown): string | undefined {
  if (error instanceof Error) {
    return error.message;
  }

  if (error === undefined || error === null) {
    return undefined;
  }

  return String(error);
}

function toWebPushSubscription(subscription: StoredPushSubscription): WebPushSubscription {
  return {
    endpoint: subscription.endpoint,
    expirationTime: subscription.expirationTime ?? null,
    keys: subscription.keys,
  };
}

function parseStoredPushSubscription(
  doc: FirebaseFirestore.QueryDocumentSnapshot
): StoredPushSubscription | null {
  const data = doc.data() as Partial<StoredPushSubscription> | undefined;

  if (!data?.endpoint || !data.keys?.auth || !data.keys.p256dh) {
    return null;
  }

  return {
    endpoint: data.endpoint,
    endpointHash: data.endpointHash || doc.id,
    expirationTime: data.expirationTime ?? null,
    keys: {
      auth: data.keys.auth,
      p256dh: data.keys.p256dh,
    },
    active: data.active,
    userAgent: data.userAgent,
    deviceLabel: data.deviceLabel,
  };
}

async function getActiveSubscriptionsForUser(userId: string): Promise<StoredPushSubscription[]> {
  const snapshot = await userDoc(userId)
    .collection(SUBSCRIPTION_COLLECTION)
    .where("active", "==", true)
    .get();

  return snapshot.docs
    .map(parseStoredPushSubscription)
    .filter((subscription): subscription is StoredPushSubscription => subscription !== null);
}

async function resolveRoleTargetUsers(roleIds: string[] = []): Promise<string[]> {
  if (roleIds.length === 0) {
    return [];
  }

  const snapshot = await adminDb()
    .collection("users")
    .where("notificationRoleIds", "array-contains-any", roleIds)
    .get();

  return snapshot.docs.map((doc) => doc.id);
}

export async function resolveNotificationTargetUserIds(
  request: Pick<SendNotificationRequest, "userIds" | "roleIds">
): Promise<string[]> {
  const explicitUserIds = request.userIds ?? [];
  const roleUserIds = await resolveRoleTargetUsers(request.roleIds);

  return Array.from(new Set([...explicitUserIds, ...roleUserIds]));
}

function userAllowsNotificationType(
  preferences: NotificationPreferences | undefined,
  notificationType: string
): boolean {
  if (preferences?.pushEnabled === false) {
    return false;
  }

  const disabledTypes = Array.isArray(preferences?.disabledTypes)
    ? preferences.disabledTypes.filter((value): value is string => typeof value === "string")
    : [];

  return !disabledTypes.includes(notificationType);
}

async function userAllowsPushNotification(userId: string, notificationType: string): Promise<boolean> {
  const snapshot = await userDoc(userId).get();
  const preferences = snapshot.data()?.notificationPreferences as NotificationPreferences | undefined;

  return userAllowsNotificationType(preferences, notificationType);
}

async function recordNotificationDeliveryAttempt(input: {
  actorId: string;
  userId: string;
  subscription: StoredPushSubscription;
  notification: PushNotificationPayload;
  status: DeliveryStatus;
  statusCode?: number;
  deactivated?: boolean;
  errorMessage?: string;
}): Promise<void> {
  await adminDb()
    .collection(DELIVERY_COLLECTION)
    .add(
      omitUndefinedValues({
        createdAt: FieldValue.serverTimestamp(),
        actorId: input.actorId,
        userId: input.userId,
        subscriptionId: input.subscription.endpointHash,
        endpointHash: input.subscription.endpointHash,
        notificationType: input.notification.type,
        notificationTag: input.notification.tag,
        notificationUrl: input.notification.url,
        notificationTitleLength: input.notification.title.length,
        status: input.status,
        statusCode: input.statusCode,
        deactivated: input.deactivated,
        errorMessage: input.errorMessage,
      })
    );
}

export function buildServiceWorkerNotificationPayload(
  notification: PushNotificationPayload
): string {
  return JSON.stringify({
    title: notification.title,
    body: notification.body,
    icon: notification.icon || "/icon-192x192.png",
    badge: notification.badge || "/icon-192x192.png",
    url: notification.url || "/",
    tag: notification.tag,
    type: notification.type,
    data: notification.data,
  });
}

export async function sendPushNotification(
  request: SendNotificationRequest,
  actorId: string
): Promise<SendNotificationResponse> {
  configureWebPush();

  const targetUserIds = await resolveNotificationTargetUserIds(request);
  const payload = buildServiceWorkerNotificationPayload(request.notification);
  const response: SendNotificationResponse = {
    success: true,
    targetedUsers: targetUserIds.length,
    subscriptions: 0,
    sent: 0,
    failed: 0,
    deactivated: 0,
    skipped: 0,
  };

  for (const userId of targetUserIds) {
    const userAllowsPush = await userAllowsPushNotification(userId, request.notification.type);
    if (!userAllowsPush) {
      response.skipped += 1;
      continue;
    }

    const subscriptions = await getActiveSubscriptionsForUser(userId);
    response.subscriptions += subscriptions.length;

    for (const subscription of subscriptions) {
      try {
        await webPush.sendNotification(toWebPushSubscription(subscription), payload);
        response.sent += 1;
        await recordNotificationDeliveryAttempt({
          actorId,
          userId,
          subscription,
          notification: request.notification,
          status: "sent",
        });
      } catch (error) {
        const statusCode = getWebPushStatusCode(error);
        const shouldDeactivate = isInvalidPushSubscriptionError(error);

        response.failed += 1;

        if (shouldDeactivate) {
          response.deactivated += 1;
          await deactivatePushSubscription(userId, subscription.endpoint, "expired_or_invalid");
        }

        await recordNotificationDeliveryAttempt({
          actorId,
          userId,
          subscription,
          notification: request.notification,
          status: "failed",
          statusCode,
          deactivated: shouldDeactivate,
          errorMessage: getErrorMessage(error),
        });
      }
    }
  }

  await writeLogEvent({
    severity: response.failed > 0 ? "warn" : "info",
    source: "api",
    event: "notification.send",
    message: "Push notification delivery attempted.",
    userId: actorId === "notification-send-secret" ? undefined : actorId,
    operation: "/api/notifications/send",
    metadata: {
      actorId,
      notificationType: request.notification.type,
      notificationTag: request.notification.tag,
      targetedUsers: response.targetedUsers,
      subscriptions: response.subscriptions,
      sent: response.sent,
      failed: response.failed,
      deactivated: response.deactivated,
      skipped: response.skipped,
    },
  });

  return response;
}
