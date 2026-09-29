import { describe, expect, it } from "vitest";
import { badgeVariants } from "./badge";
import { buttonVariants } from "./button";
import { cardVariants } from "./card";
import { selectContentVariants, selectItemVariants, selectTriggerVariants } from "./select";

describe("dashboard UI variants", () => {
  it("exposes dashboard button variants", () => {
    expect(buttonVariants({ variant: "dashboard-pill" })).toContain("dashboard-pill");
    expect(buttonVariants({ variant: "dashboard-pill-subtle" })).toContain("dashboard-pill-subtle");
    expect(buttonVariants({ variant: "dashboard-pill-icon" })).toContain("size-9");
  });

  it("exposes dashboard card variants", () => {
    expect(cardVariants({ variant: "dashboard" })).toContain("dashboard-surface");
    expect(cardVariants({ variant: "dashboard-soft" })).toContain("dashboard-surface-soft");
    expect(cardVariants({ variant: "dashboard-metric" })).toContain("dashboard-surface-metric");
  });

  it("exposes dashboard badge variants", () => {
    expect(badgeVariants({ variant: "dashboard-neutral" })).toContain("border-white/10");
    expect(badgeVariants({ variant: "dashboard-positive" })).toContain("dashboard-positive");
    expect(badgeVariants({ variant: "dashboard-critical" })).toContain("dashboard-negative");
  });

  it("exposes dashboard select variants", () => {
    expect(selectTriggerVariants({ variant: "dashboard" })).toContain("dashboard-pill");
    expect(selectContentVariants({ variant: "dashboard" })).toContain("bg-[#1c1b19]/95");
    expect(selectItemVariants({ variant: "dashboard" })).toContain("focus:bg-white/[0.075]");
  });
});
