// Use free Exchange Rate API
const API_URL = "https://api.exchangerate-api.com/v4/latest/USD";

export interface ExchangeRates {
  base: string;
  rates: Record<string, number>;
  fetchedAt: number;
}

const CACHE_KEY = "exchange_rates";
const CACHE_DURATION = 3600000; // 1 hour in milliseconds

/**
 * Get exchange rates from cache or fetch fresh rates
 * Rates are cached for 1 hour in localStorage
 */
export async function getExchangeRates(): Promise<ExchangeRates> {
  // Check localStorage cache first
  if (typeof window !== "undefined") {
    const cached = localStorage.getItem(CACHE_KEY);
    if (cached) {
      try {
        const data: ExchangeRates = JSON.parse(cached);
        if (Date.now() - data.fetchedAt < CACHE_DURATION) {
          return data;
        }
      } catch (error) {
        console.warn("Failed to parse cached exchange rates:", error);
        localStorage.removeItem(CACHE_KEY);
      }
    }
  }

  // Fetch fresh rates
  try {
    const response = await fetch(API_URL);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    const rates: ExchangeRates = {
      base: "USD",
      rates: data.rates,
      fetchedAt: Date.now(),
    };

    // Cache the rates
    if (typeof window !== "undefined") {
      localStorage.setItem(CACHE_KEY, JSON.stringify(rates));
    }

    return rates;
  } catch (error) {
    console.error("Failed to fetch exchange rates:", error);

    // Return fallback rates with 1:1 conversion
    return {
      base: "USD",
      rates: {
        USD: 1,
        CAD: 1,
        EUR: 1,
        GBP: 1,
        JPY: 1,
        AUD: 1,
        INR: 1,
      },
      fetchedAt: Date.now(),
    };
  }
}

/**
 * Clear cached exchange rates
 */
export function clearExchangeRatesCache(): void {
  if (typeof window !== "undefined") {
    localStorage.removeItem(CACHE_KEY);
  }
}
