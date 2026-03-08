import { beforeEach, describe, expect, it, vi } from "vitest";

const { getIdToken, authMock } = vi.hoisted(() => ({
  getIdToken: vi.fn<(forceRefresh?: boolean) => Promise<string>>(),
  authMock: vi.fn(),
}));

vi.mock("@/lib/firebase/config", () => ({
  auth: authMock,
}));

import {
  fetchWithFirebaseAuth,
  SESSION_EXPIRED_MESSAGE,
} from "@/lib/services/firebaseAuthenticatedApiClient";

describe("fetchWithFirebaseAuth", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    getIdToken.mockReset();
    authMock.mockReset();
    authMock.mockReturnValue({
      currentUser: {
        getIdToken,
      },
    });
  });

  it("retries once with a forced token refresh after a 401", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("{}", { status: 401 }))
      .mockResolvedValueOnce(new Response('{"ok":true}', { status: 200 }));

    vi.stubGlobal("fetch", fetchMock);
    getIdToken.mockResolvedValueOnce("token-1").mockResolvedValueOnce("token-2");

    const response = await fetchWithFirebaseAuth("/api/test", {
      method: "POST",
      body: JSON.stringify({ ok: true }),
    });

    expect(response.status).toBe(200);
    expect(getIdToken).toHaveBeenNthCalledWith(1, false);
    expect(getIdToken).toHaveBeenNthCalledWith(2, true);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const firstHeaders = new Headers(fetchMock.mock.calls[0]?.[1]?.headers);
    const secondHeaders = new Headers(fetchMock.mock.calls[1]?.[1]?.headers);

    expect(firstHeaders.get("Authorization")).toBe("Bearer token-1");
    expect(secondHeaders.get("Authorization")).toBe("Bearer token-2");
  });

  it("throws a session-expired error after a second 401", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("{}", { status: 401 }))
      .mockResolvedValueOnce(new Response("{}", { status: 401 }));

    vi.stubGlobal("fetch", fetchMock);
    getIdToken.mockResolvedValueOnce("token-1").mockResolvedValueOnce("token-2");

    await expect(
      fetchWithFirebaseAuth("/api/test", {
        method: "GET",
      })
    ).rejects.toThrow(SESSION_EXPIRED_MESSAGE);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(getIdToken).toHaveBeenNthCalledWith(1, false);
    expect(getIdToken).toHaveBeenNthCalledWith(2, true);
  });

  it("fails fast when there is no authenticated user", async () => {
    authMock.mockReturnValue({
      currentUser: null,
    });

    await expect(fetchWithFirebaseAuth("/api/test")).rejects.toThrow("Not authenticated");
  });
});
