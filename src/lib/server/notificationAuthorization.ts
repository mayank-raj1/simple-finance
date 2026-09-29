import "server-only";

import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { requireAuthenticatedUser } from "@/lib/server/auth";

export class NotificationAuthorizationError extends Error {
  readonly status: number;

  constructor(message: string, status = 403) {
    super(message);
    this.name = "NotificationAuthorizationError";
    this.status = status;
  }
}

export interface NotificationSender {
  actorId: string;
  method: "shared_secret" | "firebase_user";
  userId?: string;
}

const sendRateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

function getCommaSeparatedEnv(name: string): string[] {
  return (process.env[name] || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}

function safeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

function hasValidSendSecret(request: NextRequest): boolean {
  const configuredSecret = process.env.NOTIFICATION_SEND_SECRET;
  if (!configuredSecret) {
    return false;
  }

  const requestSecret = request.headers.get("x-notification-send-secret");
  return Boolean(requestSecret && safeEqual(requestSecret, configuredSecret));
}

function canUserSendNotifications(userId: string): boolean {
  const allowedUserIds = getCommaSeparatedEnv("NOTIFICATION_SEND_ALLOWED_USER_IDS");
  return allowedUserIds.includes("*") || allowedUserIds.includes(userId);
}

export async function authorizeNotificationSender(
  request: NextRequest
): Promise<NotificationSender> {
  if (hasValidSendSecret(request)) {
    return {
      actorId: "notification-send-secret",
      method: "shared_secret",
    };
  }

  const { userId } = await requireAuthenticatedUser(request);
  if (!canUserSendNotifications(userId)) {
    throw new NotificationAuthorizationError("You are not allowed to send notifications.");
  }

  return {
    actorId: userId,
    method: "firebase_user",
    userId,
  };
}

export function enforceNotificationSendRateLimit(actorId: string): void {
  const limit = Number(process.env.NOTIFICATION_SEND_RATE_LIMIT_PER_MINUTE || "30");
  if (!Number.isFinite(limit) || limit <= 0) {
    return;
  }

  const now = Date.now();
  const current = sendRateLimitBuckets.get(actorId);
  if (!current || current.resetAt <= now) {
    sendRateLimitBuckets.set(actorId, { count: 1, resetAt: now + 60_000 });
    return;
  }

  if (current.count >= limit) {
    throw new NotificationAuthorizationError("Notification send rate limit exceeded.", 429);
  }

  current.count += 1;
}
