import { describe, expect, it, vi } from "vitest";
import { buildLogEvent } from "./loggingService";

vi.mock("server-only", () => ({}));

vi.mock("@/lib/firebase/admin", () => ({
  adminDb: vi.fn(),
}));

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    serverTimestamp: () => "server-timestamp",
  },
}));

describe("loggingService", () => {
  it("omits undefined fields from Firestore log payloads", () => {
    const event = buildLogEvent({
      severity: "info",
      source: "system",
      event: "system.server_log_test",
      message: "Server log test",
    });

    expect(event).toEqual({
      createdAt: "server-timestamp",
      severity: "info",
      source: "system",
      event: "system.server_log_test",
      message: "Server log test",
    });
    expect(Object.values(event)).not.toContain(undefined);
  });
});
