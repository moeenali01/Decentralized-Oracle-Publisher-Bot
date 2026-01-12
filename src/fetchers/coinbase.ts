/**
 * Coinbase Price Fetcher
 *
 * Fetches cryptocurrency prices from Coinbase public API.
 * API Documentation: https://docs.cloud.coinbase.com/sign-in-with-coinbase/docs/api-prices
 */

import axios from "axios";
import logger from "../logger";
import { CoinbaseResponse } from "../types";

// Coinbase API configuration
const COINBASE_API_URL = "https://api.coinbase.com/v2/prices";
const REQUEST_TIMEOUT = 5000; // 5 seconds

// Symbol mapping: Oracle symbol -> Coinbase trading pair
const SYMBOL_MAP: Record<string, string> = {
  "ETH/USD": "ETH-USD",
  "BTC/USD": "BTC-USD",
  "SOL/USD": "SOL-USD",
  "LINK/USD": "LINK-USD",
  "AVAX/USD": "AVAX-USD",
  "MATIC/USD": "MATIC-USD",
  "DOT/USD": "DOT-USD",
  "ATOM/USD": "ATOM-USD",
  "UNI/USD": "UNI-USD",
  "AAVE/USD": "AAVE-USD",
  "MKR/USD": "MKR-USD",
  "CRV/USD": "CRV-USD",
  "LDO/USD": "LDO-USD",
  "APT/USD": "APT-USD",
  "SUI/USD": "SUI-USD",
  "ARB/USD": "ARB-USD",
  "OP/USD": "OP-USD",
  // Add more mappings as needed
};

/**
 * Convert Oracle symbol to Coinbase pair
 */
function toCoinbasePair(symbol: string): string | null {
  // Check direct mapping first
  if (SYMBOL_MAP[symbol]) {
    return SYMBOL_MAP[symbol];
  }

  // Try to construct from symbol (e.g., "ETH/USD" -> "ETH-USD")
  const parts = symbol.split("/");
  if (parts.length === 2) {
    return `${parts[0]}-${parts[1]}`;
  }

  return null;
}

/**
 * Fetch price from Coinbase
 *
 * @param symbol - Trading pair symbol (e.g., "ETH/USD")
 * @returns Price as number or null if fetch fails
 */
export async function fetchCoinbasePrice(symbol: string): Promise<number | null> {
  const startTime = Date.now();

  try {
    // Convert symbol to Coinbase pair
    const pair = toCoinbasePair(symbol);
    if (!pair) {
      logger.warn(`Coinbase: Unknown symbol mapping for ${symbol}`);
      return null;
    }

    // Build URL for spot price
    const url = `${COINBASE_API_URL}/${pair}/spot`;

    // Make API request
    const response = await axios.get<CoinbaseResponse>(url, {
      timeout: REQUEST_TIMEOUT,
      headers: {
        Accept: "application/json",
      },
    });

    // Validate response structure
    if (!response.data?.data?.amount) {
      logger.warn(`Coinbase: Invalid response structure for ${symbol}`);
      return null;
    }

    // Parse price from response
    const price = parseFloat(response.data.data.amount);
    if (isNaN(price) || price <= 0) {
      logger.warn(`Coinbase: Invalid price value for ${symbol}: ${response.data.data.amount}`);
      return null;
    }

    const duration = Date.now() - startTime;
    logger.debug(`Coinbase: ${symbol} = $${price.toFixed(4)} (${duration}ms)`);

    return price;
  } catch (error) {
    const duration = Date.now() - startTime;

    if (axios.isAxiosError(error)) {
      if (error.code === "ECONNABORTED") {
        logger.warn(`Coinbase: Request timeout for ${symbol} (${duration}ms)`);
      } else if (error.response?.status === 404) {
        logger.warn(`Coinbase: Pair not found for ${symbol} (${duration}ms)`);
      } else if (error.response?.status === 429) {
        logger.warn(`Coinbase: Rate limited for ${symbol} (${duration}ms)`);
      } else if (error.response) {
        logger.warn(
          `Coinbase: API error for ${symbol}: ${error.response.status} (${duration}ms)`
        );
      } else {
        logger.warn(`Coinbase: Network error for ${symbol}: ${error.message} (${duration}ms)`);
      }
    } else {
      logger.warn(`Coinbase: Unknown error for ${symbol}: ${error}`);
    }

    return null;
  }
}

/**
 * Get list of supported symbols
 */
export function getSupportedSymbols(): string[] {
  return Object.keys(SYMBOL_MAP);
}

export default fetchCoinbasePrice;