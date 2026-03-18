import { describe, expect, it } from "vitest";

import {
  getDashboardShellPolicy,
  isNavItemActive,
  isOverflowNavActive,
  overflowNavItems,
  primaryNavItems,
} from "@/lib/navigation";

describe("navigation config", () => {
  it("matches exact routes only for exact nav items", () => {
    const settingsItem = overflowNavItems.find((item) => item.id === "settings");

    expect(settingsItem).toBeDefined();
    expect(isNavItemActive("/settings", settingsItem!)).toBe(true);
    expect(isNavItemActive("/settings/categories", settingsItem!)).toBe(false);
  });

  it("matches nested routes for prefix nav items", () => {
    const transactionsItem = primaryNavItems.find((item) => item.id === "transactions");

    expect(transactionsItem).toBeDefined();
    expect(transactionsItem?.label).toBe("Activity");
    expect(isNavItemActive("/transactions/tx-123", transactionsItem!)).toBe(true);
  });

  it("marks overflow routes active, including settings subsections", () => {
    expect(isOverflowNavActive("/settings")).toBe(true);
    expect(isOverflowNavActive("/settings/categories")).toBe(true);
    expect(isOverflowNavActive("/settings/rules")).toBe(true);
    expect(isOverflowNavActive("/tags")).toBe(true);
    expect(isOverflowNavActive("/transactions")).toBe(false);
  });

  it("returns the correct shell policy for primary pages", () => {
    expect(getDashboardShellPolicy("/")).toEqual({
      showMobileFloatingNav: true,
      showDesktopFloatingNav: true,
      showMobileOverflowFallback: false,
      showDesktopAssistantRail: true,
      contentWidth: "workspace",
    });
    expect(getDashboardShellPolicy("/transactions")).toEqual({
      showMobileFloatingNav: true,
      showDesktopFloatingNav: true,
      showMobileOverflowFallback: false,
      showDesktopAssistantRail: true,
      contentWidth: "workspace",
    });
    expect(getDashboardShellPolicy("/budget")).toEqual({
      showMobileFloatingNav: true,
      showDesktopFloatingNav: true,
      showMobileOverflowFallback: false,
      showDesktopAssistantRail: true,
      contentWidth: "workspace",
    });
    expect(getDashboardShellPolicy("/reports")).toEqual({
      showMobileFloatingNav: true,
      showDesktopFloatingNav: true,
      showMobileOverflowFallback: false,
      showDesktopAssistantRail: true,
      contentWidth: "workspace",
    });
    expect(getDashboardShellPolicy("/settings/categories")).toEqual({
      showMobileFloatingNav: true,
      showDesktopFloatingNav: true,
      showMobileOverflowFallback: false,
      showDesktopAssistantRail: true,
      contentWidth: "workspace",
    });
    expect(getDashboardShellPolicy("/tags")).toEqual({
      showMobileFloatingNav: true,
      showDesktopFloatingNav: true,
      showMobileOverflowFallback: false,
      showDesktopAssistantRail: true,
      contentWidth: "workspace",
    });
  });

  it("hides the mobile floating nav on focused flows while keeping desktop visible", () => {
    expect(getDashboardShellPolicy("/chat")).toEqual({
      showMobileFloatingNav: false,
      showDesktopFloatingNav: true,
      showMobileOverflowFallback: true,
      showDesktopAssistantRail: false,
      contentWidth: "centered",
    });
    expect(getDashboardShellPolicy("/transactions/import")).toEqual({
      showMobileFloatingNav: false,
      showDesktopFloatingNav: true,
      showMobileOverflowFallback: true,
      showDesktopAssistantRail: true,
      contentWidth: "centered",
    });
    expect(getDashboardShellPolicy("/transactions/new")).toEqual({
      showMobileFloatingNav: false,
      showDesktopFloatingNav: true,
      showMobileOverflowFallback: true,
      showDesktopAssistantRail: true,
      contentWidth: "centered",
    });
    expect(getDashboardShellPolicy("/transactions/tx-123")).toEqual({
      showMobileFloatingNav: false,
      showDesktopFloatingNav: true,
      showMobileOverflowFallback: true,
      showDesktopAssistantRail: true,
      contentWidth: "centered",
    });
    expect(getDashboardShellPolicy("/budget/edit")).toEqual({
      showMobileFloatingNav: false,
      showDesktopFloatingNav: true,
      showMobileOverflowFallback: true,
      showDesktopAssistantRail: true,
      contentWidth: "centered",
    });
    expect(getDashboardShellPolicy("/budget/edit/march")).toEqual({
      showMobileFloatingNav: false,
      showDesktopFloatingNav: true,
      showMobileOverflowFallback: true,
      showDesktopAssistantRail: true,
      contentWidth: "centered",
    });
    expect(getDashboardShellPolicy("/settings")).toEqual({
      showMobileFloatingNav: true,
      showDesktopFloatingNav: true,
      showMobileOverflowFallback: false,
      showDesktopAssistantRail: true,
      contentWidth: "centered",
    });
    expect(getDashboardShellPolicy("/settings/rules")).toEqual({
      showMobileFloatingNav: true,
      showDesktopFloatingNav: true,
      showMobileOverflowFallback: false,
      showDesktopAssistantRail: true,
      contentWidth: "centered",
    });
  });
});
