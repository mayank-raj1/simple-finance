import type { Timestamp } from "firebase/firestore";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MerchantMapping } from "@/lib/types/merchantMapping";

vi.mock("@/lib/firebase/admin", () => ({
  adminDb: vi.fn(),
}));

vi.mock("@/lib/services/server/transactionServerService", () => ({
  getTransactionsServer: vi.fn(),
}));

import {
  buildMerchantMappingBatchWritePlan,
  createMerchantMappingLookup,
  resolveMerchantMappingFromLookup,
} from "@/lib/services/server/merchantMappingServerService";

const fakeTimestamp = {} as Timestamp;

function buildMapping(overrides: Partial<MerchantMapping> = {}): MerchantMapping {
  return {
    id: "mapping-1",
    rawPattern: "starbucks",
    cleanedName: "Starbucks",
    category: "coffee",
    subcategory: null,
    confidence: 0.92,
    source: "ai",
    useCount: 4,
    lastUsed: fakeTimestamp,
    createdAt: fakeTimestamp,
    updatedAt: fakeTimestamp,
    ...overrides,
  };
}

describe("merchantMappingServerService batch helpers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("resolves exact and fuzzy mappings from a preloaded lookup", () => {
    const lookup = createMerchantMappingLookup([
      buildMapping({
        id: "mapping-1",
        rawPattern: "starbucks coffee",
        cleanedName: "Starbucks",
      }),
      buildMapping({
        id: "mapping-2",
        rawPattern: "tim hortons",
        cleanedName: "Tim Hortons",
      }),
    ]);

    expect(resolveMerchantMappingFromLookup(lookup, "STARBUCKS COFFEE")).toMatchObject({
      id: "mapping-1",
      cleanedName: "Starbucks",
    });
    expect(resolveMerchantMappingFromLookup(lookup, "STARBUCKS")).toMatchObject({
      id: "mapping-1",
      cleanedName: "Starbucks",
    });
  });

  it("combines repeated mark-used and upsert mutations into batched write plans", () => {
    const lookup = createMerchantMappingLookup([
      buildMapping({
        id: "mapping-1",
        rawPattern: "starbucks",
        cleanedName: "Starbucks",
        category: null,
      }),
    ]);

    const plan = buildMerchantMappingBatchWritePlan(lookup, [
      { type: "markUsed", mappingId: "mapping-1" },
      {
        type: "upsert",
        input: {
          rawPattern: "STARBUCKS 123",
          cleanedName: "Starbucks",
          category: "coffee",
          subcategory: "Cafe",
          confidence: 0.88,
          source: "ai",
        },
      },
      {
        type: "upsert",
        input: {
          rawPattern: "LOCAL SHOP",
          cleanedName: "Local Shop",
          category: null,
          subcategory: null,
          confidence: 0.35,
          source: "fallback",
        },
      },
      {
        type: "upsert",
        input: {
          rawPattern: "LOCAL SHOP",
          cleanedName: "Local Shop",
          category: null,
          subcategory: null,
          confidence: 0.35,
          source: "fallback",
        },
      },
    ]);

    expect(plan.updates).toHaveLength(1);
    expect(plan.updates[0]).toMatchObject({
      mappingId: "mapping-1",
      incrementUseCount: 2,
      updateData: {
        rawPattern: "starbucks",
        cleanedName: "Starbucks",
        category: "coffee",
        subcategory: "Cafe",
        confidence: 0.88,
        source: "ai",
      },
    });

    expect(plan.creates).toHaveLength(1);
    expect(plan.creates[0]).toMatchObject({
      data: {
        rawPattern: "local shop",
        cleanedName: "Local Shop",
        category: null,
        subcategory: null,
        confidence: 0.35,
        source: "fallback",
        useCount: 2,
      },
    });
  });
});
