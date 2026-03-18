import { beforeEach, describe, expect, it, vi } from "vitest";

const firestoreMocks = vi.hoisted(() => {
  const addDoc = vi.fn();
  const collection = vi.fn((...args: unknown[]) => {
    const path = args.slice(1).join("/");
    return { path };
  });
  const deleteDoc = vi.fn();
  const doc = vi.fn((...args: unknown[]) => ({ path: args.slice(1).join("/") }));
  const getDoc = vi.fn();
  const getDocs = vi.fn();
  const limit = vi.fn((count: number) => ({ kind: "limit", count }));
  const orderBy = vi.fn((field: string, direction: string) => ({
    kind: "orderBy",
    field,
    direction,
  }));
  const query = vi.fn((...args: unknown[]) => ({ args }));
  const serverTimestamp = vi.fn(() => "SERVER_TIMESTAMP");
  const Timestamp = {
    fromDate: vi.fn((date: Date) => ({
      toDate: () => date,
    })),
  };
  const updateDoc = vi.fn();
  const where = vi.fn((field: string, operator: string, value: unknown) => ({
    kind: "where",
    field,
    operator,
    value,
  }));
  const writeBatch = vi.fn();

  return {
    addDoc,
    collection,
    deleteDoc,
    doc,
    getDoc,
    getDocs,
    limit,
    orderBy,
    query,
    serverTimestamp,
    Timestamp,
    updateDoc,
    where,
    writeBatch,
  };
});

vi.mock("firebase/firestore", () => firestoreMocks);
vi.mock("@/lib/firebase/config", () => ({
  db: vi.fn(() => "db"),
}));
vi.mock("@/lib/services/categoryService", () => ({
  getCategories: vi.fn(),
}));

import { getMonthlyTotals } from "@/lib/services/transactionService";

function buildSnapshot(id: string, data: Record<string, unknown>) {
  return {
    id,
    data: () => data,
  };
}

describe("transactionService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("calculates monthly totals from the complete month result set without applying the default limit", async () => {
    const docs = [
      ...Array.from({ length: 55 }, (_, index) =>
        buildSnapshot(`expense-${index}`, {
          type: "expense",
          amount: 100,
          excluded: false,
        })
      ),
      ...Array.from({ length: 5 }, (_, index) =>
        buildSnapshot(`income-${index}`, {
          type: "income",
          amount: 250,
          excluded: false,
        })
      ),
      buildSnapshot("excluded-income", {
        type: "income",
        amount: 9999,
        excluded: true,
      }),
    ];

    firestoreMocks.getDocs.mockResolvedValue({ docs });

    const totals = await getMonthlyTotals("user-1", 2026, 3);

    expect(totals).toEqual({
      income: 1250,
      expenses: 5500,
      net: -4250,
    });
    expect(firestoreMocks.limit).not.toHaveBeenCalled();
  });
});
