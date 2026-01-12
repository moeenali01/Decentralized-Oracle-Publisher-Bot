/**
 * Price Fetchers Index
 *
 * Exports all price fetchers and provides a registry for dynamic fetcher selection.
 * Publishers can easily add custom data sources by following the fetcher pattern.
 */

import { PriceFetcher, FetcherEntry } from "../types";
import { fetchBinancePrice } from "./binance";
import { fetchCoinGeckoPrice } from "./coingecko";
import { fetchCoinbasePrice } from "./coinbase";
import logger from "../logger";

// Export individual fetchers
export { fetchBinancePrice } from "./binance";
export { fetchCoinGeckoPrice } from "./coingecko";
export { fetchCoinbasePrice } from "./coinbase";

/**
 * Fetcher registry for dynamic source selection
 */
const fetcherRegistry: Map<string, FetcherEntry> = new Map([
  [
    "binance",
    {
      name: "Binance",
      fetcher: fetchBinancePrice,
      enabled: true,
    },
  ],
  [
    "coingecko",
    {
      name: "CoinGecko",
      fetcher: fetchCoinGeckoPrice,
      enabled: true,
    },
  ],
  [
    "coinbase",
    {
      name: "Coinbase",
      fetcher: fetchCoinbasePrice,
      enabled: true,
    },
  ],
]);

/**
 * Get a fetcher by name
 *
 * @param name - Fetcher name (case-insensitive)
 * @returns PriceFetcher function or null if not found
 */
export function getFetcher(name: string): PriceFetcher | null {
  const entry = fetcherRegistry.get(name.toLowerCase());
  if (!entry || !entry.enabled) {
    return null;
  }
  return entry.fetcher;
}

/**
 * Get all available fetchers
 */
export function getAvailableFetchers(): string[] {
  return Array.from(fetcherRegistry.entries())
    .filter(([_, entry]) => entry.enabled)
    .map(([name, _]) => name);
}

/**
 * Register a custom fetcher
 *
 * Allows publishers to add their own data sources dynamically.
 *
 * @param name - Unique name for the fetcher
 * @param fetcher - Price fetcher function
 *
 * @example
 * ```typescript
 * registerFetcher("myexchange", async (symbol) => {
 *   const response = await axios.get(`https://api.myexchange.com/price/${symbol}`);
 *   return response.data.price;
 * });
 * ```
 */
export function registerFetcher(name: string, fetcher: PriceFetcher): void {
  const lowerName = name.toLowerCase();
  if (fetcherRegistry.has(lowerName)) {
    logger.warn(`Fetcher "${name}" already registered, overwriting`);
  }
  fetcherRegistry.set(lowerName, {
    name,
    fetcher,
    enabled: true,
  });
  logger.info(`Registered custom fetcher: ${name}`);
}

/**
 * Enable or disable a fetcher
 */
export function setFetcherEnabled(name: string, enabled: boolean): void {
  const entry = fetcherRegistry.get(name.toLowerCase());
  if (entry) {
    entry.enabled = enabled;
    logger.info(`Fetcher ${name} ${enabled ? "enabled" : "disabled"}`);
  }
}

/**
 * Get fetchers by names from configuration
 *
 * @param sources - Array of source names from config
 * @returns Array of fetcher functions
 */
export function getFetchersByNames(sources: string[]): PriceFetcher[] {
  const fetchers: PriceFetcher[] = [];

  for (const source of sources) {
    const fetcher = getFetcher(source);
    if (fetcher) {
      fetchers.push(fetcher);
    } else {
      logger.warn(`Unknown or disabled fetcher: ${source}`);
    }
  }

  return fetchers;
}

/**
 * Fetcher information for logging/debugging
 */
export function getFetcherInfo(): Array<{ name: string; enabled: boolean }> {
  return Array.from(fetcherRegistry.entries()).map(([, entry]) => ({
    name: entry.name,
    enabled: entry.enabled,
  }));
}