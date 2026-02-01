/**
 * Format a number as currency
 * @param amount - Amount in cents (smallest unit)
 * @param currency - Currency code (e.g., "USD")
 * @param options - Formatting options
 */
export function formatMoney(
  amount: number,
  currency: string = "USD",
  options: {
    compact?: boolean;
    showSign?: boolean;
  } = {}
): string {
  const { compact = false, showSign = false } = options;

  // Convert from cents to dollars
  const value = amount / 100;

  const formatter = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    notation: compact ? "compact" : "standard",
    minimumFractionDigits: compact ? 0 : 2,
    maximumFractionDigits: compact ? 1 : 2,
  });

  let formatted = formatter.format(Math.abs(value));

  if (showSign && value !== 0) {
    formatted = value > 0 ? `+${formatted}` : `-${formatted}`;
  } else if (value < 0) {
    formatted = `-${formatted}`;
  }

  return formatted;
}

/**
 * Parse a currency string to cents
 * @param value - Currency string (e.g., "$1,234.56")
 * @returns Amount in cents
 */
export function parseMoney(value: string): number {
  // Remove currency symbols and commas
  const cleaned = value.replace(/[^0-9.-]/g, "");
  const parsed = parseFloat(cleaned);

  if (isNaN(parsed)) {
    return 0;
  }

  // Convert to cents
  return Math.round(parsed * 100);
}

/**
 * Convert dollars to cents
 */
export function dollarsToCents(dollars: number): number {
  return Math.round(dollars * 100);
}

/**
 * Convert cents to dollars
 */
export function centsToDollars(cents: number): number {
  return cents / 100;
}
