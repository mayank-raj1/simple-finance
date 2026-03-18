import { normalizeDateOnly } from "@/lib/services/recurringTransactionMath";
import type {
  RecurringFrequency,
  RecurringTransaction,
} from "@/lib/types/recurring";

type TimestampLike = {
  toDate(): Date;
};

export type TransactionsPageTab = "transactions" | "recurring";
export type RecurringScheduleStatus =
  | "paused"
  | "overdue"
  | "due-today"
  | "upcoming";

export interface RecurringOverview {
  activeCount: number;
  pausedCount: number;
  dueTodayCount: number;
  overdueCount: number;
  monthlyTotal: number;
}

function resolveDate(value: Date | TimestampLike): Date {
  return value instanceof Date ? value : value.toDate();
}

function toComparableDate(value: Date | TimestampLike): Date {
  return normalizeDateOnly(resolveDate(value));
}

export function parseTransactionsPageTab(
  value: string | null | undefined
): TransactionsPageTab {
  return value === "recurring" ? "recurring" : "transactions";
}

export function calculateRecurringMonthlyAmount(
  amount: number,
  frequency: RecurringFrequency
): number {
  switch (frequency) {
    case "weekly":
      return Math.round(amount * 4.33);
    case "biweekly":
      return Math.round(amount * 2.17);
    case "monthly":
      return amount;
    case "yearly":
      return Math.round(amount / 12);
    default: {
      const exhaustive: never = frequency;
      throw new Error(`Unsupported recurring frequency: ${exhaustive}`);
    }
  }
}

export function getRecurringScheduleStatus(
  schedule: RecurringTransaction,
  asOfDate: Date = new Date()
): RecurringScheduleStatus {
  if (!schedule.isActive) {
    return "paused";
  }

  const asOf = normalizeDateOnly(asOfDate);
  const nextOccurrence = toComparableDate(schedule.nextOccurrenceDate);

  if (nextOccurrence.getTime() < asOf.getTime()) {
    return "overdue";
  }

  if (nextOccurrence.getTime() === asOf.getTime()) {
    return "due-today";
  }

  return "upcoming";
}

export function sortRecurringTransactionsForDisplay(
  schedules: RecurringTransaction[]
): RecurringTransaction[] {
  return [...schedules].sort((left, right) => {
    if (left.isActive !== right.isActive) {
      return left.isActive ? -1 : 1;
    }

    const leftTime = toComparableDate(left.nextOccurrenceDate).getTime();
    const rightTime = toComparableDate(right.nextOccurrenceDate).getTime();

    if (leftTime !== rightTime) {
      return leftTime - rightTime;
    }

    return left.name.localeCompare(right.name);
  });
}

export function filterRecurringTransactions(
  schedules: RecurringTransaction[],
  options: { showInactive: boolean }
): RecurringTransaction[] {
  const filtered = options.showInactive
    ? schedules
    : schedules.filter((schedule) => schedule.isActive);

  return sortRecurringTransactionsForDisplay(filtered);
}

export function calculateRecurringOverview(
  schedules: RecurringTransaction[],
  asOfDate: Date = new Date()
): RecurringOverview {
  return schedules.reduce<RecurringOverview>(
    (summary, schedule) => {
      if (schedule.isActive) {
        summary.activeCount += 1;
        summary.monthlyTotal += calculateRecurringMonthlyAmount(
          schedule.amount,
          schedule.frequency
        );

        const status = getRecurringScheduleStatus(schedule, asOfDate);

        switch (status) {
          case "overdue":
            summary.overdueCount += 1;
            break;
          case "due-today":
            summary.dueTodayCount += 1;
            break;
          case "paused":
          case "upcoming":
            break;
          default: {
            const exhaustive: never = status;
            throw new Error(`Unsupported schedule status: ${exhaustive}`);
          }
        }
      } else {
        summary.pausedCount += 1;
      }

      return summary;
    },
    {
      activeCount: 0,
      pausedCount: 0,
      dueTodayCount: 0,
      overdueCount: 0,
      monthlyTotal: 0,
    }
  );
}
