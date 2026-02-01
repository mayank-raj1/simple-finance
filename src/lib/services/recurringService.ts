import { Transaction } from "@/lib/types/transaction";
import { RecurringPattern, RecurringGroup, RecurringFrequency } from "@/lib/types/recurring";

const MIN_TRANSACTIONS = 3; // Need at least 3 transactions to detect a pattern

/**
 * Normalize merchant name for fuzzy matching
 * Removes numbers, special chars, extra spaces, and converts to lowercase
 */
function normalizeMerchantName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[0-9#*]/g, "") // Remove numbers and special chars
    .replace(/\s+/g, " ") // Normalize whitespace
    .trim();
}

/**
 * Group transactions by similar merchant name
 */
function groupTransactionsByMerchant(transactions: Transaction[]): RecurringGroup[] {
  const groups = new Map<string, RecurringGroup>();

  // Only consider expense transactions (positive amounts)
  const expenses = transactions.filter((tx) => tx.amount > 0 && !tx.excluded);

  for (const tx of expenses) {
    const normalized = normalizeMerchantName(tx.name);

    if (!groups.has(normalized)) {
      groups.set(normalized, {
        normalizedName: normalized,
        transactions: [],
      });
    }

    groups.get(normalized)!.transactions.push({
      id: tx.id,
      name: tx.name,
      amount: tx.amount,
      date: tx.date.toDate(),
    });
  }

  return Array.from(groups.values());
}

/**
 * Calculate intervals between transaction dates in days
 */
function calculateIntervals(dates: Date[]): number[] {
  const sorted = [...dates].sort((a, b) => a.getTime() - b.getTime());
  const intervals: number[] = [];

  for (let i = 1; i < sorted.length; i++) {
    const diff = sorted[i].getTime() - sorted[i - 1].getTime();
    intervals.push(Math.round(diff / (1000 * 60 * 60 * 24))); // Convert to days
  }

  return intervals;
}

/**
 * Detect frequency based on intervals between dates
 */
function detectFrequency(dates: Date[]): {
  frequency: RecurringFrequency;
  confidence: number;
} {
  const intervals = calculateIntervals(dates);

  if (intervals.length === 0) {
    return { frequency: "monthly", confidence: 0 };
  }

  // Calculate average interval
  const avgInterval = intervals.reduce((sum, val) => sum + val, 0) / intervals.length;

  // Calculate standard deviation
  const variance =
    intervals.reduce((sum, val) => sum + Math.pow(val - avgInterval, 2), 0) / intervals.length;
  const stdDev = Math.sqrt(variance);

  // Determine frequency based on average interval
  let frequency: RecurringFrequency;
  let expectedInterval: number;

  if (avgInterval <= 10) {
    // Weekly (allow 7 +/- 3 days)
    frequency = "weekly";
    expectedInterval = 7;
  } else if (avgInterval <= 18) {
    // Biweekly (allow 14 +/- 4 days)
    frequency = "biweekly";
    expectedInterval = 14;
  } else if (avgInterval <= 45) {
    // Monthly (allow 30 +/- 15 days)
    frequency = "monthly";
    expectedInterval = 30;
  } else {
    // Yearly (allow 365 +/- 30 days)
    frequency = "yearly";
    expectedInterval = 365;
  }

  // Calculate confidence based on consistency
  // Lower standard deviation = higher confidence
  const maxStdDev = expectedInterval * 0.3; // Allow 30% deviation
  const confidence = Math.max(0, Math.min(1, 1 - stdDev / maxStdDev));

  return { frequency, confidence };
}

/**
 * Calculate next expected date based on frequency
 */
function calculateNextExpected(lastDate: Date, frequency: RecurringFrequency): Date {
  const next = new Date(lastDate);

  switch (frequency) {
    case "weekly":
      next.setDate(next.getDate() + 7);
      break;
    case "biweekly":
      next.setDate(next.getDate() + 14);
      break;
    case "monthly":
      next.setMonth(next.getMonth() + 1);
      break;
    case "yearly":
      next.setFullYear(next.getFullYear() + 1);
      break;
  }

  return next;
}

/**
 * Detect recurring transaction patterns
 * @param transactions All transactions to analyze
 * @returns Array of detected patterns sorted by confidence
 */
export function detectRecurringTransactions(transactions: Transaction[]): RecurringPattern[] {
  const groups = groupTransactionsByMerchant(transactions);
  const patterns: RecurringPattern[] = [];

  for (const group of groups) {
    // Need at least MIN_TRANSACTIONS to detect a pattern
    if (group.transactions.length < MIN_TRANSACTIONS) {
      continue;
    }

    const dates = group.transactions.map((tx) => tx.date);
    const amounts = group.transactions.map((tx) => tx.amount);

    // Detect frequency
    const { frequency, confidence: frequencyConfidence } = detectFrequency(dates);

    // Calculate average amount
    const averageAmount = Math.round(
      amounts.reduce((sum, val) => sum + val, 0) / amounts.length
    );

    // Calculate amount consistency (coefficient of variation)
    const avgAmt = amounts.reduce((sum, val) => sum + val, 0) / amounts.length;
    const amountStdDev = Math.sqrt(
      amounts.reduce((sum, val) => sum + Math.pow(val - avgAmt, 2), 0) / amounts.length
    );
    const amountCV = amountStdDev / avgAmt; // Coefficient of variation
    const amountConfidence = Math.max(0, Math.min(1, 1 - amountCV));

    // Overall confidence is average of frequency and amount confidence
    const overallConfidence = (frequencyConfidence + amountConfidence) / 2;

    // Only include patterns with reasonable confidence
    if (overallConfidence < 0.3) {
      continue;
    }

    // Get last and next dates
    const sortedDates = [...dates].sort((a, b) => b.getTime() - a.getTime());
    const lastDate = sortedDates[0];
    const nextExpected = calculateNextExpected(lastDate, frequency);

    patterns.push({
      merchantName: group.transactions[0].name, // Use original name, not normalized
      averageAmount,
      frequency,
      lastDate,
      nextExpected,
      transactionCount: group.transactions.length,
      confidence: overallConfidence,
      transactionIds: group.transactions.map((tx) => tx.id),
    });
  }

  // Sort by confidence (highest first)
  return patterns.sort((a, b) => b.confidence - a.confidence);
}

/**
 * Calculate total monthly recurring expenses
 * Converts all recurring expenses to monthly equivalent
 */
export function calculateMonthlyRecurring(patterns: RecurringPattern[]): number {
  return patterns.reduce((total, pattern) => {
    let monthlyAmount = pattern.averageAmount;

    switch (pattern.frequency) {
      case "weekly":
        monthlyAmount = pattern.averageAmount * 4.33; // Average weeks per month
        break;
      case "biweekly":
        monthlyAmount = pattern.averageAmount * 2.17; // Average biweekly periods per month
        break;
      case "monthly":
        monthlyAmount = pattern.averageAmount;
        break;
      case "yearly":
        monthlyAmount = pattern.averageAmount / 12;
        break;
    }

    return total + monthlyAmount;
  }, 0);
}
