export interface Currency {
  code: string;
  name: string;
  symbol: string;
}

export const SUPPORTED_CURRENCIES: Currency[] = [
  { code: "USD", name: "US Dollar", symbol: "$" },
  { code: "CAD", name: "Canadian Dollar", symbol: "CA$" },
  { code: "EUR", name: "Euro", symbol: "€" },
  { code: "GBP", name: "British Pound", symbol: "£" },
  { code: "JPY", name: "Japanese Yen", symbol: "¥" },
  { code: "AUD", name: "Australian Dollar", symbol: "A$" },
  { code: "INR", name: "Indian Rupee", symbol: "₹" },
];

/**
 * Get currency symbol for a given currency code
 */
export function getCurrencySymbol(code: string): string {
  const currency = SUPPORTED_CURRENCIES.find((c) => c.code === code);
  return currency?.symbol || "$";
}

/**
 * Format currency amount with proper symbol and decimal places
 * @param amount Amount in cents
 * @param currency Currency code
 */
export function formatCurrencyAmount(amount: number, currency: string): string {
  const symbol = getCurrencySymbol(currency);
  const value = amount / 100;

  // Special handling for JPY (no decimal places)
  if (currency === "JPY") {
    return `${symbol}${Math.round(value).toLocaleString()}`;
  }

  return `${symbol}${Math.abs(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Convert amount from one currency to another
 * @param amount Amount in cents in source currency
 * @param fromCurrency Source currency code
 * @param toCurrency Target currency code
 * @param rates Exchange rates object with rates relative to USD
 */
export function convertAmount(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  rates: Record<string, number>
): number {
  if (fromCurrency === toCurrency) {
    return amount;
  }

  // Convert to USD first if not already in USD
  let amountInUSD = amount;
  if (fromCurrency !== "USD") {
    const fromRate = rates[fromCurrency];
    if (!fromRate) {
      console.warn(`Exchange rate not found for ${fromCurrency}, using 1:1`);
      return amount;
    }
    amountInUSD = amount / fromRate;
  }

  // Convert from USD to target currency
  if (toCurrency === "USD") {
    return Math.round(amountInUSD);
  }

  const toRate = rates[toCurrency];
  if (!toRate) {
    console.warn(`Exchange rate not found for ${toCurrency}, using 1:1`);
    return amount;
  }

  return Math.round(amountInUSD * toRate);
}
