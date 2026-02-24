/**
 * Date Format Detection Utilities
 */

import { DateFormat, DateFormatDetectionResult } from '@/lib/types/csvImport';
import { format as formatDateFn, parse, isValid } from 'date-fns';

const DATE_FORMAT_PATTERNS: Record<DateFormat, string> = {
  [DateFormat.MM_DD_YYYY]: 'MM/dd/yyyy',
  [DateFormat.DD_MM_YYYY]: 'dd/MM/yyyy',
  [DateFormat.YYYY_MM_DD]: 'yyyy-MM-dd',
  [DateFormat.MM_DD_YYYY_DASH]: 'MM-dd-yyyy',
  [DateFormat.DD_MM_YYYY_DASH]: 'dd-MM-yyyy',
};

/**
 * Auto-detect date format from sample values
 */
export function detectDateFormat(
  values: string[]
): DateFormatDetectionResult {
  const formats = Object.values(DateFormat);
  const results: Array<{
    format: DateFormat;
    successCount: number;
    successRate: number;
  }> = [];

  // Test each format
  for (const format of formats) {
    let successCount = 0;
    const pattern = DATE_FORMAT_PATTERNS[format];

    for (const value of values) {
      if (!value) continue;
      const parsed = parse(value, pattern, new Date());
      if (isValid(parsed)) {
        successCount++;
      }
    }

    const successRate = values.length > 0 ? successCount / values.length : 0;
    results.push({ format, successCount, successRate });
  }

  // Sort by success rate
  results.sort((a, b) => b.successRate - a.successRate);

  const best = results[0];
  const confidence = best.successRate;

  return {
    format: best.format,
    confidence,
    successRate: best.successRate,
  };
}

/**
 * Parse a date string using a specific format
 */
export function parseDateWithFormat(
  dateStr: string,
  format: DateFormat
): Date | null {
  if (!dateStr) return null;

  const pattern = DATE_FORMAT_PATTERNS[format];
  const parsed = parse(dateStr, pattern, new Date());

  return isValid(parsed) ? parsed : null;
}

/**
 * Get the date-fns pattern for a DateFormat
 */
export function getDateFnsPattern(format: DateFormat): string {
  return DATE_FORMAT_PATTERNS[format];
}

/**
 * Format a date using the specified format (for preview)
 */
export function formatDateWithFormat(date: Date, format: DateFormat): string {
  const pattern = DATE_FORMAT_PATTERNS[format];

  // Guard against invalid Date objects to avoid date-fns/format throwing,
  // and fall back to the runtime's locale formatting if needed.
  if (!isValid(date)) {
    return date.toLocaleDateString();
  }

  try {
    return formatDateFn(date, pattern);
  } catch {
    // Fallback to locale-based formatting if date-fns.format fails
    return date.toLocaleDateString();
  }
}
