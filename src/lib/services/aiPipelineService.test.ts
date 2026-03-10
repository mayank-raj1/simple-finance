import type { Timestamp } from "firebase/firestore";
import type { Category } from "@/lib/types/category";
import type { ImportSource } from "@/lib/types/income";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  commitMerchantMappingBatchMutations,
  generateStructuredObject,
  applyMerchantOverrideToTransactions,
  getMerchantMappingByPattern,
  loadMerchantMappingLookup,
  listMerchantMappings,
  markMerchantMappingUsed,
  resolveMerchantMappingFromLookup,
  normalizeMerchantPattern,
  upsertMerchantMapping,
  getCategoriesServer,
  getImportSourceServer,
  getTransactionsServer,
} = vi.hoisted(() => ({
  generateStructuredObject: vi.fn(),
  commitMerchantMappingBatchMutations: vi.fn(),
  applyMerchantOverrideToTransactions: vi.fn(),
  getMerchantMappingByPattern: vi.fn(),
  loadMerchantMappingLookup: vi.fn(() => ({
    mappings: [],
    byPattern: new Map(),
    byId: new Map(),
  })),
  listMerchantMappings: vi.fn(),
  markMerchantMappingUsed: vi.fn(),
  resolveMerchantMappingFromLookup: vi.fn(() => null),
  normalizeMerchantPattern: vi.fn((value: string) => value.trim().toLowerCase()),
  upsertMerchantMapping: vi.fn(),
  getCategoriesServer: vi.fn(),
  getImportSourceServer: vi.fn(),
  getTransactionsServer: vi.fn(),
}));

vi.mock("@/lib/services/aiConfig", () => ({
  generateStructuredObject,
}));

vi.mock("@/lib/services/server/merchantMappingServerService", () => ({
  applyMerchantOverrideToTransactions,
  commitMerchantMappingBatchMutations,
  getMerchantMappingByPattern,
  loadMerchantMappingLookup,
  listMerchantMappings,
  markMerchantMappingUsed,
  resolveMerchantMappingFromLookup,
  normalizeMerchantPattern,
  upsertMerchantMapping,
}));

vi.mock("@/lib/services/server/categoryServerService", () => ({
  getCategoriesServer,
}));

vi.mock("@/lib/services/server/importSourceServerService", () => ({
  getImportSourceServer,
}));

vi.mock("@/lib/services/server/transactionServerService", () => ({
  getTransactionsServer,
}));

import {
  categorizeMerchantBatch,
  cleanupMerchantBatch,
} from "@/lib/services/aiPipelineService";

const fakeTimestamp = {} as Timestamp;

const expenseCategory: Category = {
  id: "food",
  name: "Food",
  color: "#111111",
  icon: "utensils",
  classification: "expense",
  type: "variable",
  budgetAmount: 0,
  isActive: true,
  isDefault: false,
  order: 0,
  createdAt: fakeTimestamp,
  updatedAt: fakeTimestamp,
};

const importSource: ImportSource = {
  id: "source-1",
  name: "Bank CSV",
  type: "debit",
  color: "#111111",
  icon: "banknote",
  categoryWeights: {},
  defaultCategory: "food",
  createdAt: fakeTimestamp,
  updatedAt: fakeTimestamp,
};

describe("aiPipelineService", () => {
  beforeEach(() => {
    process.env.GEMINI_API_KEY = "test-key";
    vi.clearAllMocks();
    applyMerchantOverrideToTransactions.mockResolvedValue(0);
    getMerchantMappingByPattern.mockResolvedValue(null);
    listMerchantMappings.mockResolvedValue([]);
    markMerchantMappingUsed.mockResolvedValue(undefined);
    commitMerchantMappingBatchMutations.mockResolvedValue(undefined);
    loadMerchantMappingLookup.mockResolvedValue({
      mappings: [],
      byPattern: new Map(),
      byId: new Map(),
    });
    resolveMerchantMappingFromLookup.mockReturnValue(null);
    upsertMerchantMapping.mockResolvedValue(undefined);
    getCategoriesServer.mockResolvedValue([expenseCategory]);
    getImportSourceServer.mockResolvedValue(importSource);
    getTransactionsServer.mockResolvedValue([]);
  });

  it("maps structured cleanup batch output back to every grouped transaction", async () => {
    generateStructuredObject.mockResolvedValueOnce({
      results: [
        {
          id: "tx-1",
          cleanedName: "Starbucks",
          confidence: 0.91,
        },
      ],
    });

    const result = await cleanupMerchantBatch("user-1", [
      { id: "tx-1", rawDescription: "STARBUCKS 123" },
      { id: "tx-2", rawDescription: "STARBUCKS 123" },
    ]);

    expect(generateStructuredObject).toHaveBeenCalledTimes(1);
    expect(result["tx-1"]).toMatchObject({
      cleanedName: "Starbucks",
      confidence: 0.91,
      source: "ai",
      tier: "green",
    });
    expect(result["tx-2"]).toMatchObject({
      cleanedName: "Starbucks",
      confidence: 0.91,
      source: "ai",
      tier: "green",
    });
    expect(loadMerchantMappingLookup).toHaveBeenCalledTimes(1);
    expect(commitMerchantMappingBatchMutations).toHaveBeenCalledTimes(1);
  });

  it("returns merged categorization metadata from cleanup batch when categorization is enabled", async () => {
    generateStructuredObject
      .mockResolvedValueOnce({
        results: [
          {
            id: "tx-1",
            cleanedName: "Starbucks",
            confidence: 0.91,
          },
        ],
      })
      .mockResolvedValueOnce({
        results: [
          {
            id: "tx-1",
            categoryId: "food",
            confidence: 0.84,
            subcategory: "Coffee",
          },
        ],
      });

    const result = await cleanupMerchantBatch(
      "user-1",
      [{ id: "tx-1", rawDescription: "STARBUCKS 123", type: "expense" }],
      { includeCategorization: true, importSourceId: "source-1" }
    );

    expect(result["tx-1"]).toMatchObject({
      cleanedName: "Starbucks",
      categoryId: "food",
      categorization: {
        categoryId: "food",
        confidence: 0.84,
        source: "ai",
        subcategory: "Coffee",
      },
    });
  });

  it("falls back to the import source default category when the model returns an invalid category id", async () => {
    generateStructuredObject.mockResolvedValueOnce({
      results: [
        {
          id: "tx-1",
          categoryId: "not-a-real-category",
          confidence: 0.85,
          subcategory: "Coffee",
        },
      ],
    });

    const result = await categorizeMerchantBatch("user-1", [
      {
        id: "tx-1",
        rawDescription: "STARBUCKS 123",
        cleanedMerchant: "Starbucks",
        type: "expense",
      },
    ], "source-1");

    expect(result["tx-1"]).toMatchObject({
      categoryId: "food",
      confidence: 0.85,
      source: "default",
      subcategory: "Coffee",
    });
  });

  it("loads categorization context once per request type even across multiple chunks", async () => {
    generateStructuredObject.mockResolvedValue({
      results: [],
    });

    const items = Array.from({ length: 51 }, (_, index) => ({
      id: `tx-${index}`,
      rawDescription: `STARBUCKS ${index}`,
      cleanedMerchant: "Starbucks",
      type: "expense" as const,
    }));

    await categorizeMerchantBatch("user-1", items, "source-1");

    expect(getCategoriesServer).toHaveBeenCalledTimes(1);
    expect(getImportSourceServer).toHaveBeenCalledTimes(1);
    expect(getTransactionsServer).toHaveBeenCalledTimes(1);
    expect(loadMerchantMappingLookup).toHaveBeenCalledTimes(1);
    expect(commitMerchantMappingBatchMutations).toHaveBeenCalledTimes(1);
    expect(generateStructuredObject).toHaveBeenCalledTimes(2);
  });
});
