import { describe, expect, it } from "vitest";

import {
  adjustColorForContrast,
  DARK_CARD_SURFACE,
  getAccessibleAccentStyles,
  getContrastRatio,
} from "./colorContrast";

describe("colorContrast", () => {
  it("reports the current failing red below AA on the dark card surface", () => {
    expect(getContrastRatio("#EC2222", DARK_CARD_SURFACE)).toBeLessThan(4.5);
  });

  it("lightens low-contrast semantic colors until they pass AA", () => {
    const adjusted = adjustColorForContrast("#EC2222", DARK_CARD_SURFACE);

    expect(getContrastRatio(adjusted, DARK_CARD_SURFACE)).toBeGreaterThanOrEqual(4.5);
  });

  it("raises gray-500-style metadata to AA on the dark card surface", () => {
    const adjusted = adjustColorForContrast("#737373", DARK_CARD_SURFACE);

    expect(getContrastRatio(adjusted, DARK_CARD_SURFACE)).toBeGreaterThanOrEqual(4.5);
    expect(adjusted).not.toBe("#737373");
  });

  it("keeps already-accessible accent colors unchanged", () => {
    expect(adjustColorForContrast("#12B76A", DARK_CARD_SURFACE)).toBe("#12B76A");
  });

  it("returns accessible chip styles for muted custom colors", () => {
    const accent = getAccessibleAccentStyles("#6B7280", DARK_CARD_SURFACE);

    expect(getContrastRatio(accent.color, DARK_CARD_SURFACE)).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio(accent.dotColor, DARK_CARD_SURFACE)).toBeGreaterThanOrEqual(3);
    expect(accent.backgroundColor).toMatch(/^rgba\(/);
    expect(accent.borderColor).toMatch(/^rgba\(/);
  });

  it("falls back safely for invalid color input", () => {
    const accent = getAccessibleAccentStyles("invalid", DARK_CARD_SURFACE);

    expect(accent.color).toBe("#9E9E9E");
    expect(getContrastRatio(accent.color, DARK_CARD_SURFACE)).toBeGreaterThanOrEqual(4.5);
  });
});
