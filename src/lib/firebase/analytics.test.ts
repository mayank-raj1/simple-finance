import { beforeEach, describe, expect, it, vi } from "vitest";

const analyticsInstance = { app: "analytics" };
const getAnalytics = vi.fn(() => analyticsInstance);
const isSupported = vi.fn(async () => true);
const logEvent = vi.fn();
const setUserId = vi.fn();
const getApp = vi.fn(() => ({ app: "firebase" }));

vi.mock("firebase/analytics", () => ({
  getAnalytics,
  isSupported,
  logEvent,
  setUserId,
}));

vi.mock("./config", () => ({
  default: getApp,
}));

describe("firebase analytics", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.stubGlobal("window", {});
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID", "G-TEST");
  });

  it("logs events with the package version", async () => {
    const { getAppVersion, trackFirebaseEvent } = await import("./analytics");

    await expect(trackFirebaseEvent("page_view", { page_path: "/settings" })).resolves.toBe(
      true
    );

    expect(getAppVersion()).toBe("0.1.0");
    expect(getAnalytics).toHaveBeenCalledWith({ app: "firebase" });
    expect(logEvent).toHaveBeenCalledWith(analyticsInstance, "page_view", {
      app_version: "0.1.0",
      page_path: "/settings",
    });
  });

  it("does not initialize analytics when the measurement id is missing", async () => {
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID", "");
    const { trackFirebaseEvent } = await import("./analytics");

    await expect(trackFirebaseEvent("page_view")).resolves.toBe(false);

    expect(isSupported).not.toHaveBeenCalled();
    expect(getAnalytics).not.toHaveBeenCalled();
    expect(logEvent).not.toHaveBeenCalled();
  });

  it("sets the Firebase Analytics user id", async () => {
    const { setFirebaseAnalyticsUserId } = await import("./analytics");

    await expect(setFirebaseAnalyticsUserId("user-1")).resolves.toBe(true);

    expect(setUserId).toHaveBeenCalledWith(analyticsInstance, "user-1");
  });
});
