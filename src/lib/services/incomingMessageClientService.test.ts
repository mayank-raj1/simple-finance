import { beforeEach, describe, expect, it, vi } from "vitest";

const { fetchWithFirebaseAuth } = vi.hoisted(() => ({
  fetchWithFirebaseAuth: vi.fn(),
}));

vi.mock("@/lib/services/firebaseAuthenticatedApiClient", () => ({
  fetchWithFirebaseAuth,
}));

import {
  getIncomingMessageSettingsRequest,
  saveIncomingMessageSettingsRequest,
} from "@/lib/services/incomingMessageClientService";

describe("incomingMessageClientService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("reads incoming settings with the auto-import preference", async () => {
    fetchWithFirebaseAuth.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          defaultImportSourceId: "source-1",
          autoImportReady: true,
          hasActiveToken: false,
          tokenCreatedAtIso: null,
          tokenLastUsedAtIso: null,
        }),
        { status: 200 }
      )
    );

    const settings = await getIncomingMessageSettingsRequest();

    expect(settings).toMatchObject({
      defaultImportSourceId: "source-1",
      autoImportReady: true,
    });
    expect(fetchWithFirebaseAuth).toHaveBeenCalledWith("/api/incoming/settings", {
      method: "GET",
    });
  });

  it("saves incoming settings with the auto-import preference", async () => {
    fetchWithFirebaseAuth.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          defaultImportSourceId: "source-1",
          autoImportReady: true,
          hasActiveToken: true,
          tokenCreatedAtIso: null,
          tokenLastUsedAtIso: null,
        }),
        { status: 200 }
      )
    );

    await saveIncomingMessageSettingsRequest({
      defaultImportSourceId: "source-1",
      autoImportReady: true,
    });

    expect(fetchWithFirebaseAuth).toHaveBeenCalledWith("/api/incoming/settings", {
      method: "POST",
      body: JSON.stringify({
        defaultImportSourceId: "source-1",
        autoImportReady: true,
      }),
    });
  });
});
