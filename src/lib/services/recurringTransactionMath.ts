import {
  RecurringFrequency,
} from "@/lib/types/recurring";

type TimestampLike = { toDate(): Date };

type RecurringScheduleLike = {
  frequency: RecurringFrequency;
  startDate: TimestampLike | Date;
  dayOfMonth?: number | null;
  lastGeneratedDate?: TimestampLike | Date | null;
};

type DateParts = {
  year: number;
  month: number;
  day: number;
};

function isLocalMidnight(date: Date): boolean {
  return (
    date.getHours() === 0 &&
    date.getMinutes() === 0 &&
    date.getSeconds() === 0 &&
    date.getMilliseconds() === 0
  );
}

function isUtcMidnight(date: Date): boolean {
  return (
    date.getUTCHours() === 0 &&
    date.getUTCMinutes() === 0 &&
    date.getUTCSeconds() === 0 &&
    date.getUTCMilliseconds() === 0
  );
}

function getDateParts(date: Date): DateParts {
  if (isLocalMidnight(date)) {
    return {
      year: date.getFullYear(),
      month: date.getMonth(),
      day: date.getDate(),
    };
  }

  if (isUtcMidnight(date)) {
    return {
      year: date.getUTCFullYear(),
      month: date.getUTCMonth(),
      day: date.getUTCDate(),
    };
  }

  return {
    year: date.getFullYear(),
    month: date.getMonth(),
    day: date.getDate(),
  };
}

function toUtcNoon(parts: DateParts): Date {
  return new Date(Date.UTC(parts.year, parts.month, parts.day, 12, 0, 0, 0));
}

function getDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month + 1, 0, 12, 0, 0, 0)).getUTCDate();
}

function resolveDate(value: { toDate(): Date } | Date): Date {
  return value instanceof Date ? value : value.toDate();
}

function getDayOfMonth(
  frequency: RecurringFrequency,
  startDate: Date,
  dayOfMonth?: number | null
): number | null {
  if (frequency !== "monthly") {
    return null;
  }

  const startDay = normalizeDateOnly(startDate).getUTCDate();
  const requestedDay = dayOfMonth ?? startDay;
  return Math.max(1, Math.min(31, requestedDay));
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return normalizeDateOnly(next);
}

function addMonthsClamped(date: Date, months: number, requestedDay: number): Date {
  const currentYear = date.getUTCFullYear();
  const currentMonth = date.getUTCMonth();
  const totalMonths = currentMonth + months;
  const year = currentYear + Math.floor(totalMonths / 12);
  const month = ((totalMonths % 12) + 12) % 12;
  const day = Math.min(requestedDay, getDaysInMonth(year, month));

  return toUtcNoon({ year, month, day });
}

function addYearsClamped(date: Date, years: number): Date {
  const year = date.getUTCFullYear() + years;
  const month = date.getUTCMonth();
  const day = Math.min(date.getUTCDate(), getDaysInMonth(year, month));

  return toUtcNoon({ year, month, day });
}

export function normalizeDateOnly(date: Date): Date {
  return toUtcNoon(getDateParts(date));
}

export function normalizeMonthlyStartDate(date: Date, dayOfMonth: number): Date {
  const normalized = normalizeDateOnly(date);
  const year = normalized.getUTCFullYear();
  const month = normalized.getUTCMonth();
  const clampedDay = Math.min(Math.max(dayOfMonth, 1), getDaysInMonth(year, month));

  return toUtcNoon({ year, month, day: clampedDay });
}

export function getRecurringAnchorDate(
  frequency: RecurringFrequency,
  startDate: Date,
  dayOfMonth?: number | null
): Date {
  const normalizedStart = normalizeDateOnly(startDate);
  const resolvedDayOfMonth = getDayOfMonth(frequency, normalizedStart, dayOfMonth);

  if (frequency === "monthly" && resolvedDayOfMonth !== null) {
    return normalizeMonthlyStartDate(normalizedStart, resolvedDayOfMonth);
  }

  return normalizedStart;
}

export function getNextOccurrenceAfterDate(
  frequency: RecurringFrequency,
  occurrenceDate: Date,
  dayOfMonth?: number | null
): Date {
  const normalizedOccurrence = normalizeDateOnly(occurrenceDate);

  switch (frequency) {
    case "weekly":
      return addDays(normalizedOccurrence, 7);
    case "biweekly":
      return addDays(normalizedOccurrence, 14);
    case "monthly":
      return addMonthsClamped(
        normalizedOccurrence,
        1,
        getDayOfMonth(frequency, normalizedOccurrence, dayOfMonth) ?? normalizedOccurrence.getUTCDate()
      );
    case "yearly":
      return addYearsClamped(normalizedOccurrence, 1);
    default: {
      const exhaustive: never = frequency;
      throw new Error(`Unsupported recurring frequency: ${exhaustive}`);
    }
  }
}

export function getDueOccurrenceDates(
  schedule: RecurringScheduleLike,
  asOfDate: Date
): Date[] {
  const normalizedAsOf = normalizeDateOnly(asOfDate);
  const anchorDate = getRecurringAnchorDate(
    schedule.frequency,
    resolveDate(schedule.startDate),
    schedule.dayOfMonth
  );
  const lastGeneratedDate = schedule.lastGeneratedDate
    ? normalizeDateOnly(resolveDate(schedule.lastGeneratedDate))
    : null;

  let nextOccurrence = lastGeneratedDate
    ? getNextOccurrenceAfterDate(
        schedule.frequency,
        lastGeneratedDate,
        schedule.dayOfMonth
      )
    : anchorDate;

  const dueDates: Date[] = [];

  while (nextOccurrence.getTime() <= normalizedAsOf.getTime()) {
    dueDates.push(nextOccurrence);
    nextOccurrence = getNextOccurrenceAfterDate(
      schedule.frequency,
      nextOccurrence,
      schedule.dayOfMonth
    );
  }

  return dueDates;
}

export function getNextOccurrenceDate(
  schedule: RecurringScheduleLike,
  asOfDate?: Date
): Date {
  const anchorDate = getRecurringAnchorDate(
    schedule.frequency,
    resolveDate(schedule.startDate),
    schedule.dayOfMonth
  );
  const lastGeneratedDate = schedule.lastGeneratedDate
    ? normalizeDateOnly(resolveDate(schedule.lastGeneratedDate))
    : null;

  let nextOccurrence = lastGeneratedDate
    ? getNextOccurrenceAfterDate(
        schedule.frequency,
        lastGeneratedDate,
        schedule.dayOfMonth
      )
    : anchorDate;

  if (!asOfDate) {
    return nextOccurrence;
  }

  const normalizedAsOf = normalizeDateOnly(asOfDate);

  while (nextOccurrence.getTime() <= normalizedAsOf.getTime()) {
    nextOccurrence = getNextOccurrenceAfterDate(
      schedule.frequency,
      nextOccurrence,
      schedule.dayOfMonth
    );
  }

  return nextOccurrence;
}

export function formatOccurrenceKey(date: Date): string {
  const normalized = normalizeDateOnly(date);
  const year = normalized.getUTCFullYear();
  const month = `${normalized.getUTCMonth() + 1}`.padStart(2, "0");
  const day = `${normalized.getUTCDate()}`.padStart(2, "0");

  return `${year}${month}${day}`;
}
