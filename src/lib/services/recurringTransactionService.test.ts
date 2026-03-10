import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Category } from "@/lib/types/category";
import type { RecurringTransaction } from "@/lib/types/recurring";

const firestoreMocks = vi.hoisted(() => {
  const addDoc = vi.fn();
  const collection = vi.fn((...args: unknown[]) => {
    const path = args.slice(1).join("/");
    return { path };
  });
  const deleteDoc = vi.fn();
  const doc = vi.fn((...args: unknown[]) => {
    if (typeof args[0] === "object" && args[0] !== null && "path" in args[0]) {
      return { path: `${String((args[0] as { path: string }).path)}/${String(args[1])}` };
    }
    return { path: args.slice(1).join("/") };
  });
  const getDoc = vi.fn();
  const getDocs = vi.fn();
  const query = vi.fn((...args: unknown[]) => ({ args }));
  const serverTimestamp = vi.fn(() => "SERVER_TIMESTAMP");
  const setDoc = vi.fn();
  const updateDoc = vi.fn();
  const where = vi.fn((...args: unknown[]) => ({ args }));
  const Timestamp = {
    fromDate: vi.fn((date: Date) => ({
      toDate: () => date,
    })),
  };

  return {
    addDoc,
    collection,
    deleteDoc,
    doc,
    getDoc,
    getDocs,
    query,
    serverTimestamp,
    setDoc,
    Timestamp,
    updateDoc,
    where,
  };
});

const { getCategory } = vi.hoisted(() => ({
  getCategory: vi.fn(),
}));

vi.mock("firebase/firestore", () => firestoreMocks);
vi.mock("@/lib/firebase/config", () => ({
  db: vi.fn(() => "db"),
}));
vi.mock("@/lib/services/categoryService", () => ({
  getCategory,
}));

import {
  createRecurringTransaction,
  syncRecurringTransactions,
  updateRecurringTransaction,
} from "@/lib/services/recurringTransactionService";

function buildSnapshot<T>(id: string, data: T) {
  return {
    id,
    data: () => data,
    exists: () => true,
  };
}

function buildMissingSnapshot() {
  return {
    exists: () => false,
  };
}

function buildCategory(
  overrides: Partial<Category> = {}
): Category {
  return {
    id: "category-1",
    name: "Housing",
    color: "#111111",
    icon: "home",
    classification: "expense",
    type: "fixed",
    budgetAmount: 0,
    isActive: true,
    isDefault: false,
    order: 0,
    createdAt: { seconds: 0, nanoseconds: 0 } as Category["createdAt"],
    updatedAt: { seconds: 0, nanoseconds: 0 } as Category["updatedAt"],
    ...overrides,
  };
}

function timestampLike(date: Date) {
  return {
    toDate: () => date,
  };
}

describe("recurringTransactionService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.UTC(2026, 2, 9, 12, 0, 0, 0)));
    firestoreMocks.addDoc.mockResolvedValue({ id: "recurring-1" });
    firestoreMocks.deleteDoc.mockResolvedValue(undefined);
    firestoreMocks.getDoc.mockResolvedValue(buildMissingSnapshot());
    firestoreMocks.getDocs.mockResolvedValue({ docs: [] });
    firestoreMocks.setDoc.mockResolvedValue(undefined);
    firestoreMocks.updateDoc.mockResolvedValue(undefined);
    getCategory.mockResolvedValue(buildCategory());
  });

  it("creates recurring transactions with cents, category metadata, and next occurrence", async () => {
    const id = await createRecurringTransaction("user-1", {
      name: " Rent ",
      type: "expense",
      amount: 1250.45,
      frequency: "monthly",
      startDate: new Date(Date.UTC(2026, 0, 31, 12, 0, 0, 0)),
      categoryId: "category-1",
      notes: "Monthly rent",
    });

    expect(id).toBe("recurring-1");
    expect(firestoreMocks.addDoc).toHaveBeenCalledTimes(1);

    const [, payload] = firestoreMocks.addDoc.mock.calls[0]!;
    expect(payload).toMatchObject({
      name: "Rent",
      type: "expense",
      amount: 125045,
      categoryId: "category-1",
      categoryName: "Housing",
      categoryColor: "#111111",
      currency: "USD",
      dayOfMonth: 31,
      notes: "Monthly rent",
      isActive: true,
      lastGeneratedDate: null,
      createdAt: "SERVER_TIMESTAMP",
      updatedAt: "SERVER_TIMESTAMP",
    });
    expect(payload.startDate.toDate()).toEqual(
      new Date(Date.UTC(2026, 0, 31, 12, 0, 0, 0))
    );
    expect(payload.nextOccurrenceDate.toDate()).toEqual(
      new Date(Date.UTC(2026, 0, 31, 12, 0, 0, 0))
    );
  });

  it("rejects category/type mismatches on create", async () => {
    getCategory.mockResolvedValueOnce(
      buildCategory({
        classification: "expense",
      })
    );

    await expect(
      createRecurringTransaction("user-1", {
        name: "Salary",
        type: "income",
        amount: 1000,
        frequency: "monthly",
        startDate: new Date(Date.UTC(2026, 0, 1, 12, 0, 0, 0)),
        categoryId: "category-1",
      })
    ).rejects.toThrow("Category classification must match recurring transaction type (income).");
  });

  it("updates recurring transactions and recalculates the next future occurrence", async () => {
    const existing: RecurringTransaction = {
      id: "recurring-1",
      name: "Rent",
      type: "expense",
      amount: 125000,
      currency: "USD",
      frequency: "monthly",
      startDate: timestampLike(new Date(Date.UTC(2026, 0, 15, 12, 0, 0, 0))) as RecurringTransaction["startDate"],
      dayOfMonth: 15,
      categoryId: "category-1",
      categoryName: "Housing",
      categoryColor: "#111111",
      notes: "Old note",
      isActive: true,
      lastGeneratedDate: timestampLike(
        new Date(Date.UTC(2026, 1, 15, 12, 0, 0, 0))
      ) as RecurringTransaction["lastGeneratedDate"],
      nextOccurrenceDate: timestampLike(
        new Date(Date.UTC(2026, 2, 15, 12, 0, 0, 0))
      ) as RecurringTransaction["nextOccurrenceDate"],
      createdAt: timestampLike(new Date(Date.UTC(2026, 0, 1, 12, 0, 0, 0))) as RecurringTransaction["createdAt"],
      updatedAt: timestampLike(new Date(Date.UTC(2026, 0, 1, 12, 0, 0, 0))) as RecurringTransaction["updatedAt"],
    };
    firestoreMocks.getDoc.mockResolvedValueOnce(buildSnapshot(existing.id, existing));

    await updateRecurringTransaction("user-1", "recurring-1", {
      dayOfMonth: 5,
      notes: "Updated note",
    });

    expect(firestoreMocks.updateDoc).toHaveBeenCalledTimes(1);
    const [, payload] = firestoreMocks.updateDoc.mock.calls[0]!;
    expect(payload).toMatchObject({
      name: "Rent",
      amount: 125000,
      notes: "Updated note",
      dayOfMonth: 5,
      updatedAt: "SERVER_TIMESTAMP",
    });
    expect(payload.startDate.toDate()).toEqual(
      new Date(Date.UTC(2026, 0, 5, 12, 0, 0, 0))
    );
    expect(payload.nextOccurrenceDate.toDate()).toEqual(
      new Date(Date.UTC(2026, 3, 5, 12, 0, 0, 0))
    );
  });

  it("syncs overdue recurring transactions and writes recurring metadata to generated transactions", async () => {
    const schedule: RecurringTransaction = {
      id: "recurring-1",
      name: "Gym Membership",
      type: "expense",
      amount: 5500,
      currency: "USD",
      frequency: "weekly",
      startDate: timestampLike(new Date(Date.UTC(2026, 0, 1, 12, 0, 0, 0))) as RecurringTransaction["startDate"],
      dayOfMonth: null,
      categoryId: "category-1",
      categoryName: "Housing",
      categoryColor: "#111111",
      notes: "Auto-generated",
      isActive: true,
      lastGeneratedDate: null,
      nextOccurrenceDate: timestampLike(
        new Date(Date.UTC(2026, 0, 1, 12, 0, 0, 0))
      ) as RecurringTransaction["nextOccurrenceDate"],
      createdAt: timestampLike(new Date(Date.UTC(2026, 0, 1, 12, 0, 0, 0))) as RecurringTransaction["createdAt"],
      updatedAt: timestampLike(new Date(Date.UTC(2026, 0, 1, 12, 0, 0, 0))) as RecurringTransaction["updatedAt"],
    };
    firestoreMocks.getDocs.mockResolvedValueOnce({
      docs: [buildSnapshot(schedule.id, schedule)],
    });
    firestoreMocks.getDoc.mockResolvedValue(buildMissingSnapshot());

    const result = await syncRecurringTransactions(
      "user-1",
      new Date(Date.UTC(2026, 0, 15, 12, 0, 0, 0))
    );

    expect(result).toEqual({ generatedCount: 3, scheduleCount: 1 });
    expect(firestoreMocks.setDoc).toHaveBeenCalledTimes(3);

    const [, firstPayload] = firestoreMocks.setDoc.mock.calls[0]!;
    expect(firstPayload).toMatchObject({
      type: "expense",
      name: "Gym Membership",
      amount: 5500,
      categoryId: "category-1",
      recurringTransactionId: "recurring-1",
      recurringOccurrenceKey: "20260101",
      excluded: false,
      tagIds: [],
      createdAt: "SERVER_TIMESTAMP",
      updatedAt: "SERVER_TIMESTAMP",
    });
    expect(firstPayload.recurringOccurrenceDate.toDate()).toEqual(
      new Date(Date.UTC(2026, 0, 1, 12, 0, 0, 0))
    );

    const [, updatePayload] = firestoreMocks.updateDoc.mock.calls[0]!;
    expect(updatePayload.lastGeneratedDate.toDate()).toEqual(
      new Date(Date.UTC(2026, 0, 15, 12, 0, 0, 0))
    );
    expect(updatePayload.nextOccurrenceDate.toDate()).toEqual(
      new Date(Date.UTC(2026, 0, 22, 12, 0, 0, 0))
    );
  });

  it("skips duplicate generated transactions during sync while still advancing the schedule cursor", async () => {
    const schedule: RecurringTransaction = {
      id: "recurring-1",
      name: "Salary",
      type: "income",
      amount: 200000,
      currency: "USD",
      frequency: "biweekly",
      startDate: timestampLike(new Date(Date.UTC(2026, 0, 1, 12, 0, 0, 0))) as RecurringTransaction["startDate"],
      dayOfMonth: null,
      categoryId: null,
      categoryName: null,
      categoryColor: null,
      notes: null,
      isActive: true,
      lastGeneratedDate: null,
      nextOccurrenceDate: timestampLike(
        new Date(Date.UTC(2026, 0, 1, 12, 0, 0, 0))
      ) as RecurringTransaction["nextOccurrenceDate"],
      createdAt: timestampLike(new Date(Date.UTC(2026, 0, 1, 12, 0, 0, 0))) as RecurringTransaction["createdAt"],
      updatedAt: timestampLike(new Date(Date.UTC(2026, 0, 1, 12, 0, 0, 0))) as RecurringTransaction["updatedAt"],
    };
    firestoreMocks.getDocs.mockResolvedValueOnce({
      docs: [buildSnapshot(schedule.id, schedule)],
    });
    firestoreMocks.getDoc.mockResolvedValue({
      exists: () => true,
    });

    const result = await syncRecurringTransactions(
      "user-1",
      new Date(Date.UTC(2026, 0, 15, 12, 0, 0, 0))
    );

    expect(result).toEqual({ generatedCount: 0, scheduleCount: 1 });
    expect(firestoreMocks.setDoc).not.toHaveBeenCalled();
    expect(firestoreMocks.updateDoc).toHaveBeenCalledTimes(1);
  });
});
