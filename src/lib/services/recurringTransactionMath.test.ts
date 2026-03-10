import { describe, expect, it } from "vitest";
import {
  formatOccurrenceKey,
  getDueOccurrenceDates,
  getNextOccurrenceAfterDate,
  getNextOccurrenceDate,
  getRecurringAnchorDate,
  normalizeDateOnly,
} from "@/lib/services/recurringTransactionMath";

function timestampLike(date: Date) {
  return {
    toDate: () => date,
  };
}

describe("recurringTransactionMath", () => {
  it("calculates the next occurrence for weekly, biweekly, monthly, and yearly schedules", () => {
    const baseDate = new Date(Date.UTC(2026, 0, 15, 12, 0, 0, 0));

    expect(getNextOccurrenceAfterDate("weekly", baseDate)).toEqual(
      new Date(Date.UTC(2026, 0, 22, 12, 0, 0, 0))
    );
    expect(getNextOccurrenceAfterDate("biweekly", baseDate)).toEqual(
      new Date(Date.UTC(2026, 0, 29, 12, 0, 0, 0))
    );
    expect(getNextOccurrenceAfterDate("monthly", baseDate, 15)).toEqual(
      new Date(Date.UTC(2026, 1, 15, 12, 0, 0, 0))
    );
    expect(getNextOccurrenceAfterDate("yearly", baseDate)).toEqual(
      new Date(Date.UTC(2027, 0, 15, 12, 0, 0, 0))
    );
  });

  it("clamps monthly dates to the end of shorter months", () => {
    const januaryThirtyFirst = new Date(Date.UTC(2026, 0, 31, 12, 0, 0, 0));

    expect(getRecurringAnchorDate("monthly", januaryThirtyFirst, 31)).toEqual(
      januaryThirtyFirst
    );
    expect(getNextOccurrenceAfterDate("monthly", januaryThirtyFirst, 31)).toEqual(
      new Date(Date.UTC(2026, 1, 28, 12, 0, 0, 0))
    );
    expect(
      getNextOccurrenceAfterDate(
        "monthly",
        new Date(Date.UTC(2026, 2, 31, 12, 0, 0, 0)),
        31
      )
    ).toEqual(new Date(Date.UTC(2026, 3, 30, 12, 0, 0, 0)));
  });

  it("returns only due occurrences through the requested sync date", () => {
    const dueDates = getDueOccurrenceDates(
      {
        frequency: "weekly",
        startDate: timestampLike(new Date(Date.UTC(2026, 0, 1, 12, 0, 0, 0))),
        dayOfMonth: null,
        lastGeneratedDate: null,
      },
      new Date(Date.UTC(2026, 0, 15, 12, 0, 0, 0))
    );

    expect(dueDates).toEqual([
      new Date(Date.UTC(2026, 0, 1, 12, 0, 0, 0)),
      new Date(Date.UTC(2026, 0, 8, 12, 0, 0, 0)),
      new Date(Date.UTC(2026, 0, 15, 12, 0, 0, 0)),
    ]);
  });

  it("keeps edits future-only when computing the next monthly occurrence", () => {
    const nextOccurrence = getNextOccurrenceDate(
      {
        frequency: "monthly",
        startDate: timestampLike(new Date(Date.UTC(2026, 0, 5, 12, 0, 0, 0))),
        dayOfMonth: 5,
        lastGeneratedDate: timestampLike(new Date(Date.UTC(2026, 1, 15, 12, 0, 0, 0))),
      },
      new Date(Date.UTC(2026, 2, 9, 12, 0, 0, 0))
    );

    expect(nextOccurrence).toEqual(new Date(Date.UTC(2026, 3, 5, 12, 0, 0, 0)));
  });

  it("normalizes date-only values and formats deterministic occurrence keys", () => {
    const normalized = normalizeDateOnly(new Date("2026-03-08"));

    expect(normalized).toEqual(new Date(Date.UTC(2026, 2, 8, 12, 0, 0, 0)));
    expect(formatOccurrenceKey(normalized)).toBe("20260308");
  });
});
