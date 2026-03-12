import type { Timestamp } from "firebase/firestore";
import { describe, expect, it } from "vitest";
import type { CategorizationResult, MerchantCleanupResult } from "@/lib/types/aiImport";
import type { ParsedTransaction } from "@/lib/types/import";
import type { Rule } from "@/lib/types/rule";
import {
  applyCategorySuggestions,
  collectManualMappingOverrides,
  applyManualImportTransactionUpdate,
  applyMerchantCleanupResults,
  applyMerchantOverrideToMatchingTransactions,
  applyRuleOverrides,
  summarizeImportDecisions,
} from "@/lib/utils/importTransparency";

const fakeTimestamp = {} as Timestamp;

function buildTransaction(overrides: Partial<ParsedTransaction> = {}): ParsedTransaction {
  return {
    id: "tx-1",
    date: new Date("2026-03-09T00:00:00.000Z"),
    name: "STARBUCKS 123 TORONTO ON",
    rawDescription: "STARBUCKS 123 TORONTO ON",
    amount: 595,
    type: "expense",
    selected: true,
    tagIds: [],
    ...overrides,
  };
}

function buildCleanupResult(
  overrides: Partial<MerchantCleanupResult> = {}
): MerchantCleanupResult {
  return {
    rawDescription: "STARBUCKS 123 TORONTO ON",
    rawPattern: "starbucks",
    cleanedName: "Starbucks",
    confidence: 0.91,
    tier: "green",
    source: "memory",
    categoryId: null,
    subcategory: null,
    ...overrides,
  };
}

function buildCategorizationResult(
  overrides: Partial<CategorizationResult> = {}
): CategorizationResult {
  return {
    rawDescription: "STARBUCKS 123 TORONTO ON",
    rawPattern: "starbucks",
    cleanedMerchant: "Starbucks",
    categoryId: "coffee",
    confidence: 0.82,
    tier: "green",
    source: "ai",
    subcategory: null,
    ...overrides,
  };
}

function buildRule(overrides: Partial<Rule> = {}): Rule {
  return {
    id: "rule-1",
    name: "Coffee Rule",
    enabled: true,
    conditions: [{ field: "cleanedMerchant", operator: "contains", value: "starbucks" }],
    conditionLogic: "AND",
    actions: [{ type: "setCategory", value: "dining" }],
    order: 0,
    createdAt: fakeTimestamp,
    updatedAt: fakeTimestamp,
    ...overrides,
  };
}

describe("importTransparency", () => {
  it("merges memory merchant cleanup with later AI category suggestions", () => {
    const transactions = [buildTransaction()];
    const withCleanup = applyMerchantCleanupResults(transactions, {
      "tx-1": buildCleanupResult(),
    });
    const withCategory = applyCategorySuggestions(withCleanup, {
      "tx-1": buildCategorizationResult(),
    });

    expect(withCategory[0].cleanedMerchant).toBe("Starbucks");
    expect(withCategory[0].merchantDecision?.suggestedSource).toBe("memory");
    expect(withCategory[0].categoryDecision?.suggestedSource).toBe("ai");
    expect(withCategory[0].categoryDecision?.finalSource).toBe("ai");
    expect(withCategory[0].categoryDecision?.finalCategoryId).toBe("coffee");
    expect(withCategory[0].categorizationSource).toBe("ai");
  });

  it("uses merged categorization metadata directly from cleanup results when available", () => {
    const transactions = [buildTransaction()];
    const withCleanup = applyMerchantCleanupResults(transactions, {
      "tx-1": buildCleanupResult({
        categorization: buildCategorizationResult({
          categoryId: "coffee",
          confidence: 0.82,
          tier: "green",
          source: "ai",
        }),
      }),
    });

    expect(withCleanup[0].merchantDecision?.suggestedSource).toBe("memory");
    expect(withCleanup[0].categoryDecision?.suggestedSource).toBe("ai");
    expect(withCleanup[0].categoryDecision?.finalCategoryId).toBe("coffee");
    expect(withCleanup[0].categorizationSource).toBe("ai");
  });

  it("keeps fallback merchant cleanup and applies a default source category", () => {
    const transactions = [buildTransaction({ id: "tx-2", name: "LOCAL SHOP 777" })];
    const withCleanup = applyMerchantCleanupResults(transactions, {
      "tx-2": buildCleanupResult({
        rawDescription: "LOCAL SHOP 777",
        rawPattern: "local shop",
        cleanedName: "Local Shop",
        confidence: 0.35,
        tier: "red",
        source: "fallback",
      }),
    });
    const withCategory = applyCategorySuggestions(withCleanup, {
      "tx-2": buildCategorizationResult({
        rawDescription: "LOCAL SHOP 777",
        rawPattern: "local shop",
        cleanedMerchant: "Local Shop",
        categoryId: "groceries",
        confidence: 0.35,
        tier: "red",
        source: "default",
      }),
    });

    expect(withCategory[0].merchantDecision?.suggestedSource).toBe("fallback");
    expect(withCategory[0].categoryDecision?.finalSource).toBe("default");
    expect(withCategory[0].categoryDecision?.finalCategoryId).toBe("groceries");
  });

  it("lets rules override the suggested category and marks the result as green", () => {
    const transactions = [buildTransaction()];
    const withCleanup = applyMerchantCleanupResults(transactions, {
      "tx-1": buildCleanupResult(),
    });
    const withCategory = applyCategorySuggestions(withCleanup, {
      "tx-1": buildCategorizationResult(),
    });
    const withRules = applyRuleOverrides(withCategory, [buildRule()], {
      importSourceId: "source-1",
      importSourceName: "Main Card",
    });

    expect(withRules[0].categoryDecision?.suggestedCategoryId).toBe("coffee");
    expect(withRules[0].categoryDecision?.finalCategoryId).toBe("dining");
    expect(withRules[0].categoryDecision?.finalSource).toBe("rule");
    expect(withRules[0].categoryDecision?.finalConfidence).toBe(1);
    expect(withRules[0].categorizationTier).toBe("green");
  });

  it("applies manual merchant and category updates as the final decision", () => {
    const transactions = [buildTransaction()];
    const withCleanup = applyMerchantCleanupResults(transactions, {
      "tx-1": buildCleanupResult(),
    });
    const updated = applyManualImportTransactionUpdate(withCleanup[0], {
      cleanedMerchant: "Starbucks Reserve",
      name: "Starbucks Reserve",
      categoryId: "treats",
    });

    expect(updated.merchantDecision?.finalSource).toBe("manual");
    expect(updated.merchantDecision?.finalCleanedMerchant).toBe("Starbucks Reserve");
    expect(updated.categoryDecision?.finalSource).toBe("manual");
    expect(updated.categoryDecision?.finalCategoryId).toBe("treats");
    expect(updated.categoryDecision?.finalTier).toBe("green");
  });

  it("propagates apply-to-all merchant overrides to matching raw descriptions", () => {
    const withCleanup = applyMerchantCleanupResults(
      [
        buildTransaction(),
        buildTransaction({ id: "tx-2", date: new Date("2026-03-10T00:00:00.000Z") }),
      ],
      {
        "tx-1": buildCleanupResult(),
        "tx-2": buildCleanupResult(),
      }
    );
    const manuallyUpdated = [
      applyManualImportTransactionUpdate(withCleanup[0], {
        cleanedMerchant: "Starbucks Reserve",
        name: "Starbucks Reserve",
        categoryId: "coffee",
      }),
      withCleanup[1],
    ];

    const appliedToAll = applyMerchantOverrideToMatchingTransactions(manuallyUpdated, "tx-1");

    expect(appliedToAll[0].merchantDecision?.finalSource).toBe("manual");
    expect(appliedToAll[1].merchantDecision?.finalSource).toBe("manual");
    expect(appliedToAll[1].cleanedMerchant).toBe("Starbucks Reserve");
    expect(appliedToAll[1].categoryDecision?.finalCategoryId).toBe("coffee");
  });

  it("collects only manual mapping overrides for import-time persistence", () => {
    const withCleanup = applyMerchantCleanupResults(
      [
        buildTransaction(),
        buildTransaction({
          id: "tx-2",
          rawDescription: "LOCAL SHOP 777",
          name: "LOCAL SHOP 777",
        }),
        buildTransaction({
          id: "tx-3",
          rawDescription: "STARBUCKS 123 TORONTO ON",
          name: "STARBUCKS 123 TORONTO ON",
        }),
      ],
      {
        "tx-1": buildCleanupResult(),
        "tx-2": buildCleanupResult({
          rawDescription: "LOCAL SHOP 777",
          rawPattern: "local shop",
          cleanedName: "Local Shop",
          confidence: 0.35,
          tier: "red",
          source: "fallback",
        }),
        "tx-3": buildCleanupResult(),
      }
    );

    const updated = [
      withCleanup[0],
      applyManualImportTransactionUpdate(withCleanup[1], {
        cleanedMerchant: "Local Shop Market",
        name: "Local Shop Market",
      }),
      applyManualImportTransactionUpdate(withCleanup[2], {
        categoryId: "coffee",
      }),
    ];

    expect(collectManualMappingOverrides(updated)).toEqual([
      {
        rawDescription: "LOCAL SHOP 777",
        cleanedMerchant: "Local Shop Market",
        categoryId: undefined,
      },
      {
        rawDescription: "STARBUCKS 123 TORONTO ON",
        cleanedMerchant: "Starbucks",
        categoryId: "coffee",
      },
    ]);
  });

  it("summarizes source, tier, renamed merchant, and attention counts", () => {
    const withCleanup = applyMerchantCleanupResults(
      [
        buildTransaction(),
        buildTransaction({
          id: "tx-2",
          name: "LOCAL SHOP 777",
          rawDescription: "LOCAL SHOP 777",
        }),
        buildTransaction({
          id: "tx-3",
          name: "UNKNOWN",
          rawDescription: "UNKNOWN",
        }),
      ],
      {
        "tx-1": buildCleanupResult(),
        "tx-2": buildCleanupResult({
          rawDescription: "LOCAL SHOP 777",
          rawPattern: "local shop",
          cleanedName: "Local Shop",
          confidence: 0.35,
          tier: "red",
          source: "fallback",
        }),
        "tx-3": buildCleanupResult({
          rawDescription: "UNKNOWN",
          rawPattern: "unknown",
          cleanedName: "Unknown",
          confidence: 0.35,
          tier: "red",
          source: "fallback",
        }),
      }
    );

    const withCategories = applyCategorySuggestions(withCleanup, {
      "tx-1": buildCategorizationResult(),
      "tx-2": buildCategorizationResult({
        rawDescription: "LOCAL SHOP 777",
        rawPattern: "local shop",
        cleanedMerchant: "Local Shop",
        categoryId: "groceries",
        confidence: 0.35,
        tier: "red",
        source: "default",
      }),
      "tx-3": buildCategorizationResult({
        rawDescription: "UNKNOWN",
        rawPattern: "unknown",
        cleanedMerchant: "Unknown",
        categoryId: null,
        confidence: 0.2,
        tier: "red",
        source: "ai",
      }),
    });

    const withRules = applyRuleOverrides(withCategories, [buildRule()], {
      importSourceName: "Main Card",
    });
    const finalTransactions = [
      withRules[0],
      applyManualImportTransactionUpdate(withRules[1], { categoryId: "household" }),
      withRules[2],
    ];

    const summary = summarizeImportDecisions(finalTransactions);

    expect(summary.categorySourceCounts.rule).toBe(1);
    expect(summary.categorySourceCounts.manual).toBe(1);
    expect(summary.categorySourceCounts.none).toBe(1);
    expect(summary.merchantSourceCounts.memory).toBe(1);
    expect(summary.merchantSourceCounts.fallback).toBe(2);
    expect(summary.tierCounts.green).toBe(2);
    expect(summary.tierCounts.red).toBe(1);
    expect(summary.renamedMerchants).toBe(3);
    expect(summary.ruleOverrides).toBe(1);
    expect(summary.manualOverrides).toBe(1);
    expect(summary.uncategorized).toBe(1);
    expect(summary.needsAttention).toBe(1);
  });
});
