import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

vi.mock("@/lib/firebase/admin", () => ({
  adminDb: vi.fn(),
}));

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    serverTimestamp: () => "server-timestamp",
  },
}));

vi.mock("web-push", () => ({
  default: {
    sendNotification: vi.fn(),
    setVapidDetails: vi.fn(),
  },
}));

import {
  buildPushSubscriptionRecord,
  buildServiceWorkerNotificationPayload,
  createPushSubscriptionId,
  isInvalidPushSubscriptionError,
} from "@/lib/services/server/pushNotificationService";

describe("pushNotificationService helpers", () => {
  it("creates stable endpoint hashes for subscription document IDs", () => {
    const first = createPushSubscriptionId("https://push.example.test/subscription/123");
    const second = createPushSubscriptionId("https://push.example.test/subscription/123");

    expect(first).toBe(second);
    expect(first).toHaveLength(64);
  });

  it("builds Firestore subscription records without undefined optional fields", () => {
    const record = buildPushSubscriptionRecord(
      {
        endpoint: "https://push.example.test/subscription/123",
        expirationTime: null,
        keys: {
          p256dh: "public-key",
          auth: "auth-secret",
        },
      },
      "subscription-id",
      true
    );

    expect(record).toEqual({
      createdAt: "server-timestamp",
      endpoint: "https://push.example.test/subscription/123",
      endpointHash: "subscription-id",
      expirationTime: null,
      keys: {
        p256dh: "public-key",
        auth: "auth-secret",
      },
      active: true,
      updatedAt: "server-timestamp",
      lastSubscribedAt: "server-timestamp",
      deactivatedAt: null,
      deactivationReason: null,
      failureCount: 0,
    });
    expect(Object.values(record)).not.toContain(undefined);
  });

  it("detects expired or invalid web push subscriptions", () => {
    expect(isInvalidPushSubscriptionError({ statusCode: 404 })).toBe(true);
    expect(isInvalidPushSubscriptionError({ statusCode: 410 })).toBe(true);
    expect(isInvalidPushSubscriptionError({ statusCode: 500 })).toBe(false);
    expect(isInvalidPushSubscriptionError(new Error("network failed"))).toBe(false);
  });

  it("builds the service worker payload with safe defaults", () => {
    const payload = JSON.parse(
      buildServiceWorkerNotificationPayload({
        title: "Import ready",
        body: "Transactions are ready for review.",
        type: "INCOMING_REVIEW_READY",
      })
    ) as Record<string, unknown>;

    expect(payload).toMatchObject({
      title: "Import ready",
      body: "Transactions are ready for review.",
      icon: "/icon-192x192.png",
      badge: "/icon-192x192.png",
      url: "/",
      type: "INCOMING_REVIEW_READY",
    });
  });
});
