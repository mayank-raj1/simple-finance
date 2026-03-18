import { describe, expect, it } from "vitest";
import type { Category } from "@/lib/types/category";
import type { IncomingMessageReviewItem } from "@/lib/types/incomingMessage";
import {
  buildIncomingReviewPresentation,
  getIncomingReviewStatus,
  getIncomingReviewTypeUpdate,
  matchesIncomingReviewSearch,
} from "./incomingReviewPresentation";

function createCategory(
  id: string,
  name: string,
  classification: Category["classification"]
): Category {
  return {
    id,
    name,
    color: "#ffffff",
    icon: "dot",
    classification,
    type: classification === "income" ? "income" : "variable",
    budgetAmount: 0,
    isActive: true,
    isDefault: false,
    order: 0,
    createdAt: {} as Category["createdAt"],
  };
}

function createItem(
  id: string,
  overrides: Partial<IncomingMessageReviewItem> = {}
): IncomingMessageReviewItem {
  return {
    id,
    incomingMessageId: `incoming-${id}`,
    receivedAtIso: null,
    dateOnlyIso: "2026-03-12",
    parseStatus: "parsed",
    fieldConfidence: {
      date: 1,
      merchant: 1,
      amount: 1,
      entryType: 1,
    },
    importSourceId: "card-1",
    importSourceName: "Visa",
    date: new Date("2026-03-12T12:00:00.000Z"),
    name: "Coffee Shop",
    cleanedMerchant: "Coffee Shop",
    rawDescription: "COFFEE SHOP CARD PURCHASE",
    amount: 1299,
    type: "expense",
    categoryId: "coffee",
    selected: false,
    ruleApplied: true,
    reviewIssues: [],
    ...overrides,
  };
}

describe("getIncomingReviewStatus", () => {
  it("maps clean rows to ready, warnings to review, and errors to fix", () => {
    expect(getIncomingReviewStatus(createItem("ready"))).toBe("ready");
    expect(
      getIncomingReviewStatus(
        createItem("review", {
          reviewIssues: [{ field: "notes", message: "Double-check merchant", severity: "warning" }],
        })
      )
    ).toBe("review");
    expect(
      getIncomingReviewStatus(
        createItem("fix", {
          reviewIssues: [{ field: "amount", message: "Amount required", severity: "error" }],
        })
      )
    ).toBe("fix");
  });
});

describe("matchesIncomingReviewSearch", () => {
  const categories = [createCategory("coffee", "Coffee", "expense")];

  it("matches merchant, category, source, and review note text", () => {
    const item = createItem("search", {
      importSourceName: "Checking Account",
      reviewIssues: [{ field: "notes", message: "Verify recurring payment", severity: "warning" }],
    });

    expect(matchesIncomingReviewSearch(item, "coffee", categories)).toBe(true);
    expect(matchesIncomingReviewSearch(item, "checking", categories)).toBe(true);
    expect(matchesIncomingReviewSearch(item, "recurring", categories)).toBe(true);
    expect(matchesIncomingReviewSearch(item, "rent", categories)).toBe(false);
  });
});

describe("buildIncomingReviewPresentation", () => {
  const categories = [
    createCategory("coffee", "Coffee", "expense"),
    createCategory("salary", "Salary", "income"),
  ];

  it("derives counts, selection state, filter results, grouping, and sort order", () => {
    const ready = createItem("ready", {
      date: new Date("2026-03-10T12:00:00.000Z"),
      selected: true,
    });
    const review = createItem("review", {
      incomingMessageId: "incoming-review",
      date: new Date("2026-03-11T12:00:00.000Z"),
      reviewIssues: [{ field: "notes", message: "Review source", severity: "warning" }],
      importSourceId: "bank-2",
      importSourceName: "Amex",
      selected: true,
    });
    const fix = createItem("fix", {
      incomingMessageId: "incoming-fix",
      date: new Date("2026-03-09T12:00:00.000Z"),
      reviewIssues: [{ field: "merchant", message: "Merchant required", severity: "error" }],
      selected: false,
    });

    const presentation = buildIncomingReviewPresentation({
      items: [review, fix, ready],
      categories,
      search: "",
      statusFilter: "all",
    });

    expect(presentation.counts).toEqual({
      all: 3,
      ready: 1,
      review: 1,
      fix: 1,
      selected: 2,
      selectedTotal: ready.amount + review.amount,
    });
    expect(presentation.readySelectableCount).toBe(1);
    expect(presentation.allReadySelected).toBe(true);
    expect(presentation.visibleSelectableCount).toBe(2);
    expect(presentation.visibleSelectedCount).toBe(2);
    expect(presentation.allVisibleSelectableSelected).toBe(true);
    expect(presentation.someVisibleSelectableSelected).toBe(false);
    expect(presentation.multipleSources).toBe(true);
    expect(presentation.filteredSections.map((section) => section.label)).toEqual(["Visa", "Amex"]);
    expect(
      presentation.filteredSections.flatMap((section) =>
        section.items.map((item) => item.incomingMessageId)
      )
    ).toEqual(["incoming-ready", "incoming-fix", "incoming-review"]);
  });

  it("filters by status and keeps grouping based on the filtered result set", () => {
    const readyVisa = createItem("visa", { importSourceId: "card-1", importSourceName: "Visa" });
    const readyAmex = createItem("amex", { importSourceId: "card-2", importSourceName: "Amex" });
    const fix = createItem("fix", {
      reviewIssues: [{ field: "amount", message: "Amount required", severity: "error" }],
    });

    const presentation = buildIncomingReviewPresentation({
      items: [readyVisa, readyAmex, fix],
      categories,
      search: "",
      statusFilter: "fix",
    });

    expect(presentation.filteredCount).toBe(1);
    expect(presentation.multipleSources).toBe(false);
    expect(presentation.filteredSections).toHaveLength(1);
    expect(presentation.filteredSections[0]?.items[0]?.incomingMessageId).toBe("incoming-fix");
  });

  it("supports partial visible selection state while skipping blocked rows", () => {
    const ready = createItem("ready", { selected: true });
    const review = createItem("review", {
      selected: false,
      reviewIssues: [{ field: "notes", message: "Review merchant", severity: "warning" }],
    });
    const fix = createItem("fix", {
      selected: false,
      reviewIssues: [{ field: "date", message: "Date required", severity: "error" }],
    });

    const presentation = buildIncomingReviewPresentation({
      items: [ready, review, fix],
      categories,
      search: "",
      statusFilter: "all",
    });

    expect(presentation.visibleSelectableCount).toBe(2);
    expect(presentation.visibleSelectedCount).toBe(1);
    expect(presentation.allVisibleSelectableSelected).toBe(false);
    expect(presentation.someVisibleSelectableSelected).toBe(true);
  });
});

describe("getIncomingReviewTypeUpdate", () => {
  const categories = [
    createCategory("coffee", "Coffee", "expense"),
    createCategory("salary", "Salary", "income"),
  ];

  it("clears the category when the classification no longer matches the new type", () => {
    const item = createItem("type-change", {
      categoryId: "coffee",
      type: "expense",
      amount: 5000,
      ruleApplied: true,
    });

    expect(getIncomingReviewTypeUpdate(item, "income", categories)).toEqual({
      type: "income",
      amount: -5000,
      categoryId: undefined,
      ruleApplied: false,
    });
  });

  it("preserves the category when it still matches the new type", () => {
    const item = createItem("type-stays", {
      categoryId: "salary",
      type: "income",
      amount: -5000,
      ruleApplied: true,
    });

    expect(getIncomingReviewTypeUpdate(item, "income", categories)).toEqual({
      type: "income",
      amount: -5000,
      categoryId: "salary",
      ruleApplied: true,
    });
  });
});
