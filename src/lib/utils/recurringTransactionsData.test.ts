import { describe, expect, it } from "vitest";
import type { RecurringTransaction } from "@/lib/types/recurring";
import {
  calculateRecurringOverview,
  filterRecurringTransactions,
  getRecurringScheduleStatus,
  parseTransactionsPageTab,
} from "@/lib/utils/recurringTransactionsData";

function timestampLike(date: Date) {
  return {
    toDate: () => date,
  };
}

function buildRecurringTransaction(
  overrides: Partial<RecurringTransaction> = {}
): RecurringTransaction {
  return {
    id: "recurring-1",
    name: "Rent",
    type: "expense",
    amount: 120000,
    currency: "USD",
    frequency: "monthly",
    startDate: timestampLike(
      new Date(Date.UTC(2026, 0, 1, 12, 0, 0, 0))
    ) as RecurringTransaction["startDate"],
    dayOfMonth: 1,
    categoryId: "housing",
    categoryName: "Housing",
    categoryColor: "#111111",
    notes: null,
    isActive: true,
    lastGeneratedDate: null,
    nextOccurrenceDate: timestampLike(
      new Date(Date.UTC(2026, 2, 14, 12, 0, 0, 0))
    ) as RecurringTransaction["nextOccurrenceDate"],
    createdAt: timestampLike(
      new Date(Date.UTC(2026, 0, 1, 12, 0, 0, 0))
    ) as RecurringTransaction["createdAt"],
    updatedAt: timestampLike(
      new Date(Date.UTC(2026, 0, 1, 12, 0, 0, 0))
    ) as RecurringTransaction["updatedAt"],
    ...overrides,
  };
}

describe("recurringTransactionsData", () => {
  it("defaults invalid or missing tab values to transactions", () => {
    expect(parseTransactionsPageTab(undefined)).toBe("transactions");
    expect(parseTransactionsPageTab(null)).toBe("transactions");
    expect(parseTransactionsPageTab("invalid")).toBe("transactions");
    expect(parseTransactionsPageTab("recurring")).toBe("recurring");
  });

  it("derives schedule status from active state and next occurrence date", () => {
    const asOfDate = new Date(Date.UTC(2026, 2, 14, 15, 30, 0, 0));

    expect(
      getRecurringScheduleStatus(
        buildRecurringTransaction({
          nextOccurrenceDate: timestampLike(
            new Date(Date.UTC(2026, 2, 13, 12, 0, 0, 0))
          ) as RecurringTransaction["nextOccurrenceDate"],
        }),
        asOfDate
      )
    ).toBe("overdue");

    expect(
      getRecurringScheduleStatus(
        buildRecurringTransaction({
          nextOccurrenceDate: timestampLike(
            new Date(Date.UTC(2026, 2, 14, 12, 0, 0, 0))
          ) as RecurringTransaction["nextOccurrenceDate"],
        }),
        asOfDate
      )
    ).toBe("due-today");

    expect(
      getRecurringScheduleStatus(
        buildRecurringTransaction({
          isActive: false,
        }),
        asOfDate
      )
    ).toBe("paused");
  });

  it("filters inactive schedules by default and keeps active ones sorted first", () => {
    const schedules = [
      buildRecurringTransaction({
        id: "paused-1",
        name: "Paused payroll",
        isActive: false,
        type: "income",
        nextOccurrenceDate: timestampLike(
          new Date(Date.UTC(2026, 2, 10, 12, 0, 0, 0))
        ) as RecurringTransaction["nextOccurrenceDate"],
      }),
      buildRecurringTransaction({
        id: "active-2",
        name: "Internet",
        nextOccurrenceDate: timestampLike(
          new Date(Date.UTC(2026, 2, 20, 12, 0, 0, 0))
        ) as RecurringTransaction["nextOccurrenceDate"],
      }),
      buildRecurringTransaction({
        id: "active-1",
        name: "Rent",
        nextOccurrenceDate: timestampLike(
          new Date(Date.UTC(2026, 2, 14, 12, 0, 0, 0))
        ) as RecurringTransaction["nextOccurrenceDate"],
      }),
    ];

    expect(
      filterRecurringTransactions(schedules, { showInactive: false }).map(
        (schedule) => schedule.id
      )
    ).toEqual(["active-1", "active-2"]);

    expect(
      filterRecurringTransactions(schedules, { showInactive: true }).map(
        (schedule) => schedule.id
      )
    ).toEqual(["active-1", "active-2", "paused-1"]);
  });

  it("summarizes active, paused, due, overdue, and monthly totals", () => {
    const asOfDate = new Date(Date.UTC(2026, 2, 14, 12, 0, 0, 0));
    const summary = calculateRecurringOverview(
      [
        buildRecurringTransaction({
          id: "weekly-1",
          frequency: "weekly",
          amount: 10000,
          nextOccurrenceDate: timestampLike(
            new Date(Date.UTC(2026, 2, 14, 12, 0, 0, 0))
          ) as RecurringTransaction["nextOccurrenceDate"],
        }),
        buildRecurringTransaction({
          id: "monthly-1",
          frequency: "monthly",
          amount: 120000,
          nextOccurrenceDate: timestampLike(
            new Date(Date.UTC(2026, 2, 10, 12, 0, 0, 0))
          ) as RecurringTransaction["nextOccurrenceDate"],
        }),
        buildRecurringTransaction({
          id: "paused-1",
          isActive: false,
          amount: 50000,
          nextOccurrenceDate: timestampLike(
            new Date(Date.UTC(2026, 2, 25, 12, 0, 0, 0))
          ) as RecurringTransaction["nextOccurrenceDate"],
        }),
      ],
      asOfDate
    );

    expect(summary).toEqual({
      activeCount: 2,
      pausedCount: 1,
      dueTodayCount: 1,
      overdueCount: 1,
      monthlyTotal: 163300,
    });
  });
});
