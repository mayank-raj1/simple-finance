import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { verifyIdToken } = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
}));

vi.mock("@/lib/firebase/admin", () => ({
  adminAuth: () => ({
    verifyIdToken,
  }),
}));

import { RequestAuthError, requireAuthenticatedUser } from "@/lib/server/auth";

describe("requireAuthenticatedUser", () => {
  beforeEach(() => {
    verifyIdToken.mockReset();
    vi.restoreAllMocks();
  });

  it("rejects requests without an authorization header", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    await expect(
      requireAuthenticatedUser(new NextRequest("http://localhost/api/test"))
    ).rejects.toBeInstanceOf(RequestAuthError);

    expect(warnSpy).toHaveBeenCalledWith(
      "Request authentication failed.",
      expect.objectContaining({
        reason: "missing_header",
      })
    );
  });

  it("rejects malformed bearer headers", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    await expect(
      requireAuthenticatedUser(
        new NextRequest("http://localhost/api/test", {
          headers: {
            authorization: "Token nope",
          },
        })
      )
    ).rejects.toBeInstanceOf(RequestAuthError);

    expect(warnSpy).toHaveBeenCalledWith(
      "Request authentication failed.",
      expect.objectContaining({
        reason: "invalid_header",
      })
    );
  });

  it("logs the underlying verification error and returns a generic auth error", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    verifyIdToken.mockRejectedValue(
      Object.assign(new Error("token expired"), {
        code: "auth/id-token-expired",
      })
    );

    await expect(
      requireAuthenticatedUser(
        new NextRequest("http://localhost/api/test", {
          headers: {
            authorization: "Bearer token-123",
          },
        })
      )
    ).rejects.toMatchObject({
      message: "Invalid or expired auth token.",
      status: 401,
    });

    expect(warnSpy).toHaveBeenCalledWith(
      "Request authentication failed.",
      expect.objectContaining({
        reason: "verify_failed",
        code: "auth/id-token-expired",
        message: "token expired",
      })
    );
  });

  it("returns the authenticated uid on success", async () => {
    verifyIdToken.mockResolvedValue({ uid: "user-123" });

    await expect(
      requireAuthenticatedUser(
        new NextRequest("http://localhost/api/test", {
          headers: {
            authorization: "Bearer token-123",
          },
        })
      )
    ).resolves.toEqual({ userId: "user-123" });
  });
});
