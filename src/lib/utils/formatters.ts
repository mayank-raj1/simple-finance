/**
 * Common formatting utilities
 */

/**
 * Format currency amount (in cents) to display string
 * @param amount Amount in cents
 * @param currency Currency code (default: USD)
 */
export function formatCurrency(amount: number, currency: string = 'USD'): string {
  const value = amount / 100;

  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(value));
}

/**
 * Format date to display string
 */
export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

/**
 * Format percentage
 */
export function formatPercentage(value: number, decimals: number = 1): string {
  return `${value.toFixed(decimals)}%`;
}
