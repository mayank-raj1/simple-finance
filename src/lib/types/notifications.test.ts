import { describe, expect, it } from "vitest";
import {
  pushSubscriptionPayloadSchema,
  sendNotificationRequestSchema,
} from "@/lib/types/notifications";

describe("notification schemas", () => {
  it("accepts a complete browser push subscription payload", () => {
    const result = pushSubscriptionPayloadSchema.safeParse({
      endpoint: "https://push.example.test/subscription/123",
      expirationTime: null,
      keys: {
        p256dh: "public-key",
        auth: "auth-secret",
      },
      userAgent: "Mozilla/5.0",
      deviceLabel: "Desktop Chrome",
    });

    expect(result.success).toBe(true);
  });

  it("rejects incomplete push subscription payloads", () => {
    const result = pushSubscriptionPayloadSchema.safeParse({
      endpoint: "https://push.example.test/subscription/123",
      keys: {
        p256dh: "public-key",
      },
    });

    expect(result.success).toBe(false);
  });

  it("requires at least one target for send requests", () => {
    const result = sendNotificationRequestSchema.safeParse({
      notification: {
        title: "Budget update",
        body: "Your monthly summary is ready.",
        type: "BUDGET_SUMMARY_READY",
      },
    });

    expect(result.success).toBe(false);
  });

  it("accepts direct user and role send targets", () => {
    const result = sendNotificationRequestSchema.safeParse({
      userIds: ["user-1"],
      roleIds: ["finance-admin"],
      notification: {
        title: "Import ready",
        body: "Transactions are ready for review.",
        type: "INCOMING_REVIEW_READY",
        url: "/transactions/incoming",
      },
    });

    expect(result.success).toBe(true);
  });
});
