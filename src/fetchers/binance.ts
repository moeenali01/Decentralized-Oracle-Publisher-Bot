/**
 * Binance Price Fetcher
 *
 * Fetches cryptocurrency prices from Binance public API.
 * API Documentation: https://binance-docs.github.io/apidocs/spot/en/
 */

import axios from "axios";
import logger from "../logger";
import { BinanceTickerResponse } from "../types";

// Binance API configuration
const BINANCE_API_URL = "https://api.binance.com/api/v3/ticker/price";
const REQUEST_TIMEOUT = 5000; // 5 seconds

// Symbol mapping: Oracle symbol -> Binance symbol
const SYMBOL_MAP: Record<string, string> = {
  "ETH/USD": "ETHUSDT",
  "BTC/USD": "BTCUSDT",
  "SOL/USD": "SOLUSDT",
  "LINK/USD": "LINKUSDT",
  "AVAX/USD": "AVAXUSDT",
  "MATIC/USD": "MATICUSDT",
  "DOT/USD": "DOTUSDT",
  "ATOM/USD": "ATOMUSDT",
  "ARB/USD": "ARBUSDT",
  "OP/USD": "OPUSDT",
  // Add more mappings as needed
};

/**
 * Convert Oracle symbol to Binance symbol
 */
function toBinanceSymbol(symbol: string): string | null {
  // Check direct mapping first
  if (SYMBOL_MAP[symbol]) {
    return SYMBOL_MAP[symbol];
  }

  // Try to construct from symbol
  const parts = symbol.split("/");
  if (parts.length === 2) {
    const [base, quote] = parts;
    // Binance uses USDT for USD pairs
    const binanceQuote = quote === "USD" ? "USDT" : quote;
    return `${base}${binanceQuote}`;
  }

  return null;
}

/**
 * Fetch price from Binance
 *
 * @param symbol - Trading pair symbol (e.g., "ETH/USD")
 * @returns Price as number or null if fetch fails
 */
export async function fetchBinancePrice(symbol: string): Promise<number | null> {
  const startTime = Date.now();

  try {
    // Convert symbol
    const binanceSymbol = toBinanceSymbol(symbol);
    if (!binanceSymbol) {
      logger.warn(`Binance: Unknown symbol mapping for ${symbol}`);
      return null;
    }

    // Make API request
    const response = await axios.get<BinanceTickerResponse>(BINANCE_API_URL, {
      params: { symbol: binanceSymbol },
      timeout: REQUEST_TIMEOUT,
      headers: {
        Accept: "application/json",
      },
    });

    // Validate response
    if (!response.data || !response.data.price) {
      logger.warn(`Binance: Invalid response for ${symbol}`);
      return null;
    }

    // Parse price
    const price = parseFloat(response.data.price);
    if (isNaN(price) || price <= 0) {
      logger.warn(`Binance: Invalid price value for ${symbol}: ${response.data.price}`);
      return null;
    }

    const duration = Date.now() - startTime;
    logger.debug(`Binance: ${symbol} = $${price.toFixed(4)} (${duration}ms)`);

    return price;
  } catch (error) {
    const duration = Date.now() - startTime;

    if (axios.isAxiosError(error)) {
      if (error.code === "ECONNABORTED") {
        logger.warn(`Binance: Request timeout for ${symbol} (${duration}ms)`);
      } else if (error.response) {
        logger.warn(
          `Binance: API error for ${symbol}: ${error.response.status} (${duration}ms)`
        );
      } else {
        logger.warn(`Binance: Network error for ${symbol}: ${error.message} (${duration}ms)`);
      }
    } else {
      logger.warn(`Binance: Unknown error for ${symbol}: ${error}`);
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

export default fetchBinancePrice;