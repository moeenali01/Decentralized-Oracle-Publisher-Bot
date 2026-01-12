/**
 * CoinGecko Price Fetcher
 *
 * Fetches cryptocurrency prices from CoinGecko public API.
 * API Documentation: https://www.coingecko.com/en/api/documentation
 */

import axios from "axios";
import logger from "../logger";
import { CoinGeckoResponse } from "../types";

// CoinGecko API configuration
const COINGECKO_API_URL = "https://api.coingecko.com/api/v3/simple/price";
const REQUEST_TIMEOUT = 10000; // 10 seconds (CoinGecko can be slow)

// Symbol mapping: Oracle symbol -> CoinGecko coin ID
const SYMBOL_MAP: Record<string, string> = {
  "ETH/USD": "ethereum",
  "BTC/USD": "bitcoin",
  "SOL/USD": "solana",
  "LINK/USD": "chainlink",
  "AVAX/USD": "avalanche-2",
  "MATIC/USD": "matic-network",
  "DOT/USD": "polkadot",
  "ATOM/USD": "cosmos",
  "ARB/USD": "arbitrum",
  "OP/USD": "optimism",
  "UNI/USD": "uniswap",
  "AAVE/USD": "aave",
  "MKR/USD": "maker",
  "CRV/USD": "curve-dao-token",
  "LDO/USD": "lido-dao",
  "APT/USD": "aptos",
  "SUI/USD": "sui",
  "SEI/USD": "sei-network",
  "TIA/USD": "celestia",
  "INJ/USD": "injective-protocol",
  // Add more mappings as needed
};

/**
 * Convert Oracle symbol to CoinGecko coin ID
 */
function toCoinGeckoId(symbol: string): string | null {
  // Check direct mapping
  if (SYMBOL_MAP[symbol]) {
    return SYMBOL_MAP[symbol];
  }

  // Try to extract base symbol and lookup
  const parts = symbol.split("/");
  if (parts.length === 2) {
    const base = parts[0].toLowerCase();
    // Try common patterns
    for (const [key, value] of Object.entries(SYMBOL_MAP)) {
      if (key.toLowerCase().startsWith(base)) {
        return value;
      }
    }
  }

  return null;
}

/**
 * Fetch price from CoinGecko
 *
 * @param symbol - Trading pair symbol (e.g., "ETH/USD")
 * @returns Price as number or null if fetch fails
 */
export async function fetchCoinGeckoPrice(symbol: string): Promise<number | null> {
  const startTime = Date.now();

  try {
    // Convert symbol to CoinGecko ID
    const coinId = toCoinGeckoId(symbol);
    if (!coinId) {
      logger.warn(`CoinGecko: Unknown symbol mapping for ${symbol}`);
      return null;
    }

    // Determine quote currency
    const quote = symbol.split("/")[1]?.toLowerCase() || "usd";

    // Make API request
    const response = await axios.get<CoinGeckoResponse>(COINGECKO_API_URL, {
      params: {
        ids: coinId,
        vs_currencies: quote,
      },
      timeout: REQUEST_TIMEOUT,
      headers: {
        Accept: "application/json",
      },
    });

    // Validate response
    if (!response.data || !response.data[coinId]) {
      logger.warn(`CoinGecko: No data in response for ${symbol}`);
      return null;
    }

    const priceData = response.data[coinId];
    const price = priceData[quote as keyof typeof priceData];

    if (typeof price !== "number" || isNaN(price) || price <= 0) {
      logger.warn(`CoinGecko: Invalid price value for ${symbol}: ${price}`);
      return null;
    }

    const duration = Date.now() - startTime;
    logger.debug(`CoinGecko: ${symbol} = $${price.toFixed(4)} (${duration}ms)`);

    return price;
  } catch (error) {
    const duration = Date.now() - startTime;

    if (axios.isAxiosError(error)) {
      if (error.code === "ECONNABORTED") {
        logger.warn(`CoinGecko: Request timeout for ${symbol} (${duration}ms)`);
      } else if (error.response?.status === 429) {
        logger.warn(`CoinGecko: Rate limited for ${symbol} (${duration}ms)`);
      } else if (error.response) {
        logger.warn(
          `CoinGecko: API error for ${symbol}: ${error.response.status} (${duration}ms)`
        );
      } else {
        logger.warn(`CoinGecko: Network error for ${symbol}: ${error.message} (${duration}ms)`);
      }
    } else {
      logger.warn(`CoinGecko: Unknown error for ${symbol}: ${error}`);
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

export default fetchCoinGeckoPrice;