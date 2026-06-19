import type { Timestamp } from "firebase-admin/firestore";
import type { ParsedTransaction } from "@/lib/types/import";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  generateStructuredObject,
  adminDb,
  prepareTransactionsForImportReview,
  cleanupMerchantBatch,
  categorizeMerchantBatch,
  getRulesServer,
  getImportSourceServer,
  createBulkTransactionsServer,
} = vi.hoisted(() => ({
  generateStructuredObject: vi.fn(),
  adminDb: vi.fn(() => ({
    collection: vi.fn(),
    batch: vi.fn(),
    runTransaction: vi.fn(),
  })),
  prepareTransactionsForImportReview: vi.fn(),
  cleanupMerchantBatch: vi.fn(),
  categorizeMerchantBatch: vi.fn(),
  getRulesServer: vi.fn(),
  getImportSourceServer: vi.fn(),
  createBulkTransactionsServer: vi.fn(),
}));

vi.mock("@/lib/services/aiConfig", () => ({
  generateStructuredObject,
}));

vi.mock("@/lib/firebase/admin", () => ({
  adminDb,
}));

vi.mock("@/lib/services/importPreparationService", () => ({
  prepareTransactionsForImportReview,
}));

vi.mock("@/lib/services/aiPipelineService", () => ({
  cleanupMerchantBatch,
  categorizeMerchantBatch,
  getConfidenceTier: (confidence: number) => {
    if (confidence >= 0.8) return "green";
    if (confidence >= 0.5) return "yellow";
    return "red";
  },
}));

vi.mock("@/lib/services/server/ruleServerService", () => ({
  getRulesServer,
}));

vi.mock("@/lib/services/server/importSourceServerService", () => ({
  getImportSourceServer,
}));

vi.mock("@/lib/services/server/transactionServerService", () => ({
  createBulkTransactionsServer,
}));

import {
  commitIncomingMessageReviewServer,
  createIncomingSeedTransaction,
  discardIncomingMessagesServer,
  getIncomingMessageSettingsServer,
  getIncomingMessageReviewServer,
  getIncomingMessageSummaryServer,
  parseIncomingMessageBatchWithGemini,
  processIncomingMessagesServer,
  updateIncomingMessageSettingsServer,
} from "@/lib/services/server/incomingMessageServerService";

const fakeTimestamp = {
  toDate: () => new Date("2026-03-13T15:00:00.000Z"),
} as Timestamp;

type StoredIncomingMessageFixture = {
  status: string;
  rawMessage?: string;
  receivedAt?: Timestamp | null;
  processingStartedAt?: Timestamp | null;
  parseStatus?: "parsed" | "partial" | "unparsed" | null;
  fieldConfidence?: {
    date: number | null;
    merchant: number | null;
    amount: number | null;
    entryType: number | null;
  } | null;
  dateOnlyIso?: string | null;
  importSourceId?: string | null;
  importSourceName?: string | null;
  reviewDraft?: {
    id: string;
    name: string;
    rawDescription?: string;
    cleanedMerchant?: string;
    amount: number;
    type: "income" | "expense";
    selected: boolean;
    tagIds?: string[];
    reviewIssues?: Array<{ severity: "error" | "warning"; field: string; message: string }>;
  } | null;
};

function createDocSnapshot(id: string, data: StoredIncomingMessageFixture | undefined) {
  return {
    id,
    exists: Boolean(data),
    data: () => data,
    ref: { id },
  };
}

function createQuerySnapshot(entries: Array<[string, StoredIncomingMessageFixture]>) {
  return {
    size: entries.length,
    empty: entries.length === 0,
    docs: entries.map(([id, data]) => createDocSnapshot(id, data)),
  };
}

function createStoredReviewMessage(
  incomingMessageId: string,
  status: "awaiting_review" | "failed_parse"
): StoredIncomingMessageFixture {
  return {
    status,
    receivedAt: fakeTimestamp,
    parseStatus: status === "failed_parse" ? "unparsed" : "parsed",
    fieldConfidence: {
      date: 0.9,
      merchant: 0.88,
      amount: 0.92,
      entryType: 0.86,
    },
    dateOnlyIso: "2026-03-13",
    importSourceId: "source-1",
    importSourceName: "Visa",
    reviewDraft: {
      id: `txn-${incomingMessageId}`,
      name: "Blue Bottle",
      rawDescription: "Blue Bottle coffee",
      cleanedMerchant: "Blue Bottle",
      amount: 680,
      type: "expense",
      selected: true,
      tagIds: [],
      reviewIssues: [],
    },
  };
}

function setupIncomingMessageDb(
  messages: Record<string, StoredIncomingMessageFixture>,
  userData: Record<string, unknown> = {}
) {
  const batch = {
    set: vi.fn((ref: { id: string }, data: Partial<StoredIncomingMessageFixture>) => {
      if (messages[ref.id]) {
        messages[ref.id] = { ...messages[ref.id], ...data };
      }
    }),
    update: vi.fn((ref: { id: string }, data: Partial<StoredIncomingMessageFixture>) => {
      if (messages[ref.id]) {
        messages[ref.id] = { ...messages[ref.id], ...data };
      }
    }),
    commit: vi.fn(async () => undefined),
  };

  const docRefs = new Map<
    string,
    {
      id: string;
      get: ReturnType<typeof vi.fn>;
    }
  >();

  const createStatusQuery = (status: string) => {
    const query = {
      limit: vi.fn(() => query),
      get: vi.fn(async () =>
        createQuerySnapshot(
          Object.entries(messages).filter(([, data]) => data.status === status) as Array<
            [string, StoredIncomingMessageFixture]
          >
        )
      ),
    };
    return query;
  };

  const messageCollection = {
    where: vi.fn((_field: string, _operator: string, status: string) => createStatusQuery(status)),
    doc: vi.fn((id: string) => {
      const existingRef = docRefs.get(id);
      if (existingRef) {
        return existingRef;
      }

      const nextRef = {
        id,
        get: vi.fn(async () => createDocSnapshot(id, messages[id])),
      };
      docRefs.set(id, nextRef);
      return nextRef;
    }),
  };

  const userDocRef = {
    collection: vi.fn(() => messageCollection),
    get: vi.fn(async () => ({ data: () => userData })),
    set: vi.fn(
      async (data: { incomingMessageSettings?: Record<string, unknown> }) => {
        userData.incomingMessageSettings = {
          ...((userData.incomingMessageSettings as Record<string, unknown> | undefined) || {}),
          ...(data.incomingMessageSettings || {}),
        };
      }
    ),
  };

  const db = {
    collection: vi.fn((name: string) => {
      if (name !== "users") {
        throw new Error(`Unexpected collection: ${name}`);
      }

      return {
        doc: vi.fn(() => userDocRef),
      };
    }),
    batch: vi.fn(() => batch),
    runTransaction: vi.fn(
      async (
        callback: (transaction: {
          get: (ref: { id: string }) => Promise<ReturnType<typeof createDocSnapshot>>;
          update: (ref: { id: string }, data: Partial<StoredIncomingMessageFixture>) => void;
        }) => unknown
      ) =>
        callback({
          get: async (ref) => createDocSnapshot(ref.id, messages[ref.id]),
          update: (ref, data) => {
            if (messages[ref.id]) {
              messages[ref.id] = { ...messages[ref.id], ...data };
            }
          },
        })
    ),
  };

  adminDb.mockReturnValue(db);

  return {
    batch,
    docRefs,
    userDocRef,
  };
}

describe("incomingMessageServerService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prepareTransactionsForImportReview.mockResolvedValue({ transactions: [] });
    getRulesServer.mockResolvedValue([]);
    getImportSourceServer.mockResolvedValue(null);
    createBulkTransactionsServer.mockResolvedValue({ imported: 0, transactionIds: [] });
  });

  it("defaults missing auto-import settings to false", async () => {
    setupIncomingMessageDb(
      {},
      {
        incomingMessageSettings: {
          defaultImportSourceId: "source-1",
        },
      }
    );

    const settings = await getIncomingMessageSettingsServer("user-1");

    expect(settings).toMatchObject({
      defaultImportSourceId: "source-1",
      autoImportReady: false,
      hasActiveToken: false,
    });
  });

  it("saves the incoming default source and auto-import preference", async () => {
    const { userDocRef } = setupIncomingMessageDb(
      {},
      {
        incomingMessageSettings: {
          defaultImportSourceId: "source-old",
          autoImportReady: false,
          activeTokenHash: "token-hash-1",
        },
      }
    );
    getImportSourceServer.mockResolvedValue({ id: "source-1", name: "Visa" });

    const settings = await updateIncomingMessageSettingsServer("user-1", {
      defaultImportSourceId: "source-1",
      autoImportReady: true,
    });

    expect(userDocRef.set).toHaveBeenCalledWith(
      expect.objectContaining({
        incomingMessageSettings: expect.objectContaining({
          defaultImportSourceId: "source-1",
          autoImportReady: true,
        }),
      }),
      { merge: true }
    );
    expect(settings).toMatchObject({
      defaultImportSourceId: "source-1",
      autoImportReady: true,
      hasActiveToken: true,
    });
  });

  it("batches structured parsing into chunks and fills in omitted items", async () => {
    const items = Array.from({ length: 21 }, (_, index) => ({
      id: `msg-${index}`,
      rawMessage: `transaction ${index}`,
      receivedAt: fakeTimestamp,
    }));

    generateStructuredObject
      .mockResolvedValueOnce({
        results: items.slice(0, 20).map((item) => ({
          id: item.id,
          status: "parsed",
          extracted: {
            dateIso: "2026-03-12",
            merchant: "Coffee Shop",
            amountText: "4.50",
            entryType: "debit",
          },
          fieldConfidence: {
            date: 0.9,
            merchant: 0.91,
            amount: 0.93,
            entryType: 0.88,
          },
          missingFields: [],
          notes: [],
        })),
      })
      .mockResolvedValueOnce({
        results: [],
      });

    const result = await parseIncomingMessageBatchWithGemini(items, "America/Toronto");

    expect(generateStructuredObject).toHaveBeenCalledTimes(2);
    expect(Object.keys(result)).toHaveLength(21);
    expect(result["msg-0"]).toMatchObject({
      status: "parsed",
      extracted: {
        merchant: "Coffee Shop",
      },
    });
    expect(result["msg-20"]).toMatchObject({
      status: "unparsed",
      missingFields: ["date", "merchant", "amount", "entryType"],
    });
  });

  it("retries incoming parsing without search grounding when grounded parsing fails", async () => {
    const items = [
      {
        id: "msg-1",
        rawMessage: "2$ spend on china express",
        receivedAt: fakeTimestamp,
      },
    ];

    generateStructuredObject
      .mockRejectedValueOnce(Object.assign(new Error("Quota exceeded"), { statusCode: 429 }))
      .mockResolvedValueOnce({
        results: [
          {
            id: "msg-1",
            status: "parsed",
            extracted: {
              dateIso: "2026-03-13",
              merchant: "China Express",
              amountText: "2.00",
              entryType: "debit",
            },
            fieldConfidence: {
              date: 0.8,
              merchant: 0.95,
              amount: 0.95,
              entryType: 0.95,
            },
            missingFields: [],
            notes: [],
          },
        ],
      });

    const result = await parseIncomingMessageBatchWithGemini(items, "America/Toronto");

    expect(generateStructuredObject).toHaveBeenCalledTimes(2);
    expect(generateStructuredObject).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ useGoogleSearchGrounding: true })
    );
    expect(generateStructuredObject).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ useGoogleSearchGrounding: false })
    );
    expect(result["msg-1"]).toMatchObject({
      status: "parsed",
      extracted: {
        merchant: "China Express",
        amountText: "2.00",
        entryType: "debit",
      },
      missingFields: [],
    });
  });

  it("creates actionable review drafts for partial parse results", () => {
    const transaction = createIncomingSeedTransaction(
      {
        id: "msg-1",
        rawMessage: "Paid utilities last Friday",
        receivedAt: fakeTimestamp,
        importSourceId: "source-1",
        importSourceName: "Visa",
      },
      {
        id: "msg-1",
        status: "partial",
        extracted: {
          dateIso: "2026-03-07",
          merchant: "Utilities",
          amountText: null,
          entryType: null,
        },
        fieldConfidence: {
          date: 0.84,
          merchant: 0.9,
          amount: null,
          entryType: null,
        },
        missingFields: ["amount", "entryType"],
        notes: ["Direction was ambiguous."],
      }
    );

    expect(transaction.selected).toBe(false);
    expect(transaction.cleanedMerchant).toBe("Utilities");
    expect(transaction.reviewIssues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          field: "amount",
          severity: "error",
        }),
        expect.objectContaining({
          field: "type",
          severity: "error",
        }),
        expect.objectContaining({
          field: "notes",
          severity: "warning",
        }),
      ])
    );
  });

  it("keeps ready processed messages in review when auto-import is disabled", async () => {
    const { batch } = setupIncomingMessageDb(
      {
        "msg-ready": {
          status: "queued",
          rawMessage: "Coffee Shop $4.50 debit today",
          receivedAt: fakeTimestamp,
          importSourceId: "source-1",
          importSourceName: "Visa",
        },
      },
      {
        incomingMessageSettings: {
          defaultImportSourceId: "source-1",
          autoImportReady: false,
        },
      }
    );
    generateStructuredObject.mockResolvedValueOnce({
      results: [
        {
          id: "msg-ready",
          status: "parsed",
          extracted: {
            dateIso: "2026-03-13",
            merchant: "Coffee Shop",
            amountText: "4.50",
            entryType: "debit",
          },
          fieldConfidence: {
            date: 0.9,
            merchant: 0.91,
            amount: 0.93,
            entryType: 0.88,
          },
          missingFields: [],
          notes: [],
        },
      ],
    });
    prepareTransactionsForImportReview.mockImplementation(async ({ transactions }: { transactions: ParsedTransaction[] }) => ({
      transactions,
    }));

    const result = await processIncomingMessagesServer("user-1", "America/Toronto");

    expect(result).toMatchObject({
      processedCount: 1,
      claimedCount: 1,
      autoImportedCount: 0,
      summary: {
        awaitingReview: 1,
      },
    });
    expect(createBulkTransactionsServer).not.toHaveBeenCalled();
    expect(batch.set).toHaveBeenCalledWith(
      expect.objectContaining({ id: "msg-ready" }),
      expect.objectContaining({
        status: "awaiting_review",
      }),
      { merge: true }
    );
  });

  it("auto-imports only zero-issue processed messages when auto-import is enabled", async () => {
    const { batch } = setupIncomingMessageDb(
      {
        "msg-ready": {
          status: "queued",
          rawMessage: "Coffee Shop $4.50 debit today",
          receivedAt: fakeTimestamp,
          importSourceId: "source-1",
          importSourceName: "Visa",
        },
        "msg-warning": {
          status: "queued",
          rawMessage: "Bookstore $12.00 debit today maybe work",
          receivedAt: fakeTimestamp,
          importSourceId: "source-1",
          importSourceName: "Visa",
        },
        "msg-error": {
          status: "queued",
          rawMessage: "Paid utilities today debit",
          receivedAt: fakeTimestamp,
          importSourceId: "source-1",
          importSourceName: "Visa",
        },
      },
      {
        incomingMessageSettings: {
          defaultImportSourceId: "source-1",
          autoImportReady: true,
        },
      }
    );
    generateStructuredObject.mockResolvedValueOnce({
      results: [
        {
          id: "msg-ready",
          status: "parsed",
          extracted: {
            dateIso: "2026-03-13",
            merchant: "Coffee Shop",
            amountText: "4.50",
            entryType: "debit",
          },
          fieldConfidence: {
            date: 0.9,
            merchant: 0.91,
            amount: 0.93,
            entryType: 0.88,
          },
          missingFields: [],
          notes: [],
        },
        {
          id: "msg-warning",
          status: "parsed",
          extracted: {
            dateIso: "2026-03-13",
            merchant: "Bookstore",
            amountText: "12.00",
            entryType: "debit",
          },
          fieldConfidence: {
            date: 0.9,
            merchant: 0.91,
            amount: 0.93,
            entryType: 0.88,
          },
          missingFields: [],
          notes: ["Merchant may need review."],
        },
        {
          id: "msg-error",
          status: "partial",
          extracted: {
            dateIso: "2026-03-13",
            merchant: "Utilities",
            amountText: null,
            entryType: "debit",
          },
          fieldConfidence: {
            date: 0.9,
            merchant: 0.91,
            amount: null,
            entryType: 0.88,
          },
          missingFields: ["amount"],
          notes: [],
        },
      ],
    });
    prepareTransactionsForImportReview.mockImplementation(async ({ transactions }: { transactions: ParsedTransaction[] }) => ({
      transactions,
    }));
    createBulkTransactionsServer.mockResolvedValue({ imported: 1, transactionIds: ["txn-db-1"] });

    const result = await processIncomingMessagesServer("user-1", "America/Toronto");

    expect(result).toMatchObject({
      processedCount: 3,
      claimedCount: 3,
      autoImportedCount: 1,
      summary: {
        awaitingReview: 2,
      },
    });
    expect(createBulkTransactionsServer).toHaveBeenCalledTimes(1);
    expect(createBulkTransactionsServer).toHaveBeenCalledWith(
      "user-1",
      "source-1",
      [expect.objectContaining({ id: "msg-ready", selected: true })],
      "Visa"
    );
    expect(batch.set).toHaveBeenCalledWith(
      expect.objectContaining({ id: "msg-ready" }),
      expect.objectContaining({
        status: "imported",
        importedTransactionId: "txn-db-1",
      }),
      { merge: true }
    );
    expect(batch.set).toHaveBeenCalledWith(
      expect.objectContaining({ id: "msg-warning" }),
      expect.objectContaining({
        status: "awaiting_review",
      }),
      { merge: true }
    );
    expect(batch.set).toHaveBeenCalledWith(
      expect.objectContaining({ id: "msg-error" }),
      expect.objectContaining({
        status: "awaiting_review",
      }),
      { merge: true }
    );
  });

  it("folds legacy failed-parse messages into the awaiting-review summary count", async () => {
    setupIncomingMessageDb({
      "queued-1": { status: "queued" },
      "processing-1": { status: "processing" },
      "review-1": createStoredReviewMessage("review-1", "awaiting_review"),
      "review-2": createStoredReviewMessage("review-2", "failed_parse"),
    });

    const summary = await getIncomingMessageSummaryServer("user-1");

    expect(summary).toEqual({
      queued: 1,
      processing: 1,
      awaitingReview: 2,
    });
  });

  it("returns both awaiting-review and legacy failed-parse items in the review payload", async () => {
    setupIncomingMessageDb({
      "review-1": createStoredReviewMessage("review-1", "awaiting_review"),
      "review-2": createStoredReviewMessage("review-2", "failed_parse"),
    });

    const result = await getIncomingMessageReviewServer("user-1");

    expect(result.summary).toEqual({
      queued: 0,
      processing: 0,
      awaitingReview: 2,
    });
    expect(result.items.map((item) => item.incomingMessageId).sort()).toEqual([
      "review-1",
      "review-2",
    ]);
  });

  it("allows importing a legacy failed-parse review item", async () => {
    const { batch } = setupIncomingMessageDb({
      "review-1": createStoredReviewMessage("review-1", "failed_parse"),
    });
    createBulkTransactionsServer.mockResolvedValue({ imported: 1, transactionIds: ["txn-db-1"] });

    const result = await commitIncomingMessageReviewServer("user-1", [
      {
        incomingMessageId: "review-1",
        transaction: {
          id: "txn-review-1",
          name: "Blue Bottle",
          rawDescription: "Blue Bottle coffee",
          cleanedMerchant: "Blue Bottle",
          amount: 680,
          type: "expense",
          tagIds: [],
          notes: "",
          selected: true,
          dateIso: "2026-03-13T12:00:00.000Z",
        },
      },
    ]);

    expect(result).toEqual({ imported: 1 });
    expect(batch.set).toHaveBeenCalledWith(
      expect.objectContaining({ id: "review-1" }),
      expect.objectContaining({
        status: "imported",
        importedTransactionId: "txn-db-1",
      }),
      { merge: true }
    );
  });

  it("allows discarding a legacy failed-parse review item", async () => {
    const { batch } = setupIncomingMessageDb({
      "review-1": createStoredReviewMessage("review-1", "failed_parse"),
    });

    const result = await discardIncomingMessagesServer("user-1", ["review-1"]);

    expect(result).toEqual({ discarded: 1 });
    expect(batch.set).toHaveBeenCalledWith(
      expect.objectContaining({ id: "review-1" }),
      expect.objectContaining({
        status: "discarded",
      }),
      { merge: true }
    );
  });
});
