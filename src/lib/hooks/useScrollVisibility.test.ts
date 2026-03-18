import { describe, expect, it } from "vitest";

import { resolveScrollVisibilityState } from "@/lib/hooks/useScrollVisibility";

describe("resolveScrollVisibilityState", () => {
  it("stays visible near the top", () => {
    expect(
      resolveScrollVisibilityState({
        currentScrollTop: 12,
        state: { anchorScrollTop: 50, visible: false },
      })
    ).toEqual({
      anchorScrollTop: 12,
      visible: true,
    });
  });

  it("hides after downward scroll passes the threshold", () => {
    expect(
      resolveScrollVisibilityState({
        currentScrollTop: 40,
        state: { anchorScrollTop: 28, visible: true },
      })
    ).toEqual({
      anchorScrollTop: 40,
      visible: false,
    });
  });

  it("does not toggle for small downward movement", () => {
    expect(
      resolveScrollVisibilityState({
        currentScrollTop: 33,
        state: { anchorScrollTop: 28, visible: true },
      })
    ).toEqual({
      anchorScrollTop: 28,
      visible: true,
    });
  });

  it("shows again after upward scroll passes the threshold", () => {
    expect(
      resolveScrollVisibilityState({
        currentScrollTop: 72,
        state: { anchorScrollTop: 82, visible: false },
      })
    ).toEqual({
      anchorScrollTop: 72,
      visible: true,
    });
  });
});
