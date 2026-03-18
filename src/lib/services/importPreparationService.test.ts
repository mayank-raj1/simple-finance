import { describe, expect, it, vi } from "vitest";
import { prepareTransactionsForImportReview } from "@/lib/services/importPreparationService";
import { ParsedTransaction } from "@/lib/types/import";
import { Rule } from "@/lib/types/rule";

const baseTransaction = (overrides: Partial<ParsedTransaction>): ParsedTransaction => ({
  id: "tx-1",
  date: new Date("2026-03-10T12:00:00.000Z"),
  name: "Unknown",
  rawDescription: "Unknown",
  cleanedMerchant: "Unknown",
  amount: 1599,
  type: "expense",
  selected: true,
  ...overrides,
});

describe("prepareTransactionsForImportReview", () => {
  it("uses cleanup batching for low-confidence merchants and direct categorization for seeded merchants", async () => {
    const cleanupBatch = vi.fn().mockResolvedValue({
      "tx-clean": {
        rawDescription: "STARBUCKS 123",
        rawPattern: "starbucks",
        cleanedName: "Starbucks",
        confidence: 0.91,
        tier: "green",
        source: "ai",
        categoryId: "food",
        subcategory: null,
        categorization: {
          rawDescription: "STARBUCKS 123",
          rawPattern: "starbucks",
          cleanedMerchant: "Starbucks",
          categoryId: "food",
          confidence: 0.88,
          tier: "green",
          source: "ai",
          subcategory: null,
        },
      },
    });
    const categorizeBatch = vi.fn().mockResolvedValue({
      "tx-seed": {
        rawDescription: "AMAZON MARKETPLACE",
        rawPattern: "amazon",
        cleanedMerchant: "Amazon",
        categoryId: "shopping",
        confidence: 0.81,
        tier: "green",
        source: "ai",
        subcategory: null,
      },
    });
    const rules: Rule[] = [];

    const result = await prepareTransactionsForImportReview({
      userId: "user-1",
      transactions: [
        baseTransaction({
          id: "tx-seed",
          name: "Amazon",
          rawDescription: "AMAZON MARKETPLACE",
          cleanedMerchant: "Amazon",
          merchantDecision: {
            rawDescription: "AMAZON MARKETPLACE",
            suggestedCleanedMerchant: "Amazon",
            finalCleanedMerchant: "Amazon",
            suggestedSource: "ai",
            finalSource: "ai",
            suggestedConfidence: 0.92,
            finalConfidence: 0.92,
            suggestedTier: "green",
            finalTier: "green",
          },
        }),
        baseTransaction({
          id: "tx-clean",
          name: "",
          rawDescription: "STARBUCKS 123",
          cleanedMerchant: "",
        }),
      ],
      rules,
      importSourceId: "source-1",
      importSourceName: "Main Card",
      cleanupBatch,
      categorizeBatch,
      skipMerchantCleanupIds: new Set(["tx-seed"]),
    });

    expect(cleanupBatch).toHaveBeenCalledWith(
      "user-1",
      [
        {
          id: "tx-clean",
          rawDescription: "STARBUCKS 123",
          type: "expense",
        },
      ],
      {
        includeCategorization: true,
        importSourceId: "source-1",
      }
    );
    expect(categorizeBatch).toHaveBeenCalledWith(
      "user-1",
      [
        {
          id: "tx-seed",
          rawDescription: "AMAZON MARKETPLACE",
          cleanedMerchant: "Amazon",
          type: "expense",
        },
      ],
      "source-1"
    );

    expect(result.transactions.find((transaction) => transaction.id === "tx-seed")).toMatchObject({
      cleanedMerchant: "Amazon",
      categoryId: "shopping",
      categorizationSource: "ai",
    });
    expect(result.transactions.find((transaction) => transaction.id === "tx-clean")).toMatchObject({
      cleanedMerchant: "Starbucks",
      categoryId: "food",
      categorizationSource: "ai",
    });
  });
});
