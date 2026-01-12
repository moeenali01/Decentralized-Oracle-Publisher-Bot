/**
 * Price Aggregator Module
 *
 * Fetches prices from multiple sources in parallel and calculates
 * a median price with confidence scoring.
 */

import { AggregatedPrice, FetchResult, PriceFetcher } from "./types";
import { getFetcher } from "./fetchers";
import logger, { logAggregation } from "./logger";

/**
 * Calculate median of an array of numbers
 */
function calculateMedian(values: number[]): number {
  if (values.length === 0) {
    throw new Error("Cannot calculate median of empty array");
  }

  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);

  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

/**
 * Calculate standard deviation
 */
function calculateStdDev(values: number[], mean: number): number {
  if (values.length <= 1) {
    return 0;
  }

  const squaredDiffs = values.map((v) => Math.pow(v - mean, 2));
  const avgSquaredDiff = squaredDiffs.reduce((a, b) => a + b, 0) / values.length;
  return Math.sqrt(avgSquaredDiff);
}

/**
 * Calculate confidence score based on price variance
 *
 * Confidence is 1.0 when all prices are identical,
 * and decreases as variance increases.
 */
function calculateConfidence(values: number[], median: number): number {
  if (values.length <= 1) {
    return 1.0;
  }

  const stdDev = calculateStdDev(values, median);
  const coefficientOfVariation = stdDev / median;

  // Convert to confidence score (0 to 1)
  // CV of 0% = confidence 1.0
  // CV of 1% = confidence ~0.99
  // CV of 5% = confidence ~0.95
  // CV of 10% = confidence ~0.90
  const confidence = Math.exp(-coefficientOfVariation * 10);

  return Math.max(0, Math.min(1, confidence));
}

/**
 * Detect outliers using IQR method
 */
function detectOutliers(values: number[]): { valid: number[]; outliers: number[] } {
  if (values.length < 4) {
    return { valid: values, outliers: [] };
  }

  const sorted = [...values].sort((a, b) => a - b);
  const q1Index = Math.floor(sorted.length * 0.25);
  const q3Index = Math.floor(sorted.length * 0.75);
  const q1 = sorted[q1Index];
  const q3 = sorted[q3Index];
  const iqr = q3 - q1;

  const lowerBound = q1 - 1.5 * iqr;
  const upperBound = q3 + 1.5 * iqr;

  const valid: number[] = [];
  const outliers: number[] = [];

  for (const value of values) {
    if (value >= lowerBound && value <= upperBound) {
      valid.push(value);
    } else {
      outliers.push(value);
    }
  }

  return { valid, outliers };
}

/**
 * Fetch price from a single source with timing
 */
async function fetchWithTiming(
  source: string,
  symbol: string,
  fetcher: PriceFetcher
): Promise<FetchResult> {
  try {
    const price = await fetcher(symbol);
    return {
      source,
      price,
      timestamp: Date.now(),
    };
  } catch (error) {
    return {
      source,
      price: null,
      timestamp: Date.now(),
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Fetch aggregated price from multiple sources
 *
 * Algorithm:
 * 1. Fetch prices from all sources in parallel
 * 2. Filter out failed fetches (null prices)
 * 3. Detect and optionally remove outliers
 * 4. Validate minimum source requirement
 * 5. Calculate median price
 * 6. Calculate confidence score
 *
 * @param symbol - Trading pair symbol (e.g., "ETH/USD")
 * @param sources - Array of source names to fetch from
 * @param minSources - Minimum successful sources required
 * @returns Aggregated price result or null if validation fails
 */
export async function fetchAggregatedPrice(
  symbol: string,
  sources: string[],
  minSources: number
): Promise<AggregatedPrice | null> {
  const timestamp = Date.now();

  logger.debug(`Fetching ${symbol} from ${sources.length} sources`);

  // Get fetcher functions
  const fetcherPairs: Array<{ source: string; fetcher: PriceFetcher }> = [];
  for (const source of sources) {
    const fetcher = getFetcher(source);
    if (fetcher) {
      fetcherPairs.push({ source, fetcher });
    } else {
      logger.warn(`Skipping unknown source: ${source}`);
    }
  }

  if (fetcherPairs.length === 0) {
    logger.error(`No valid fetchers for ${symbol}`);
    return null;
  }

  // Fetch from all sources in parallel
  const results = await Promise.all(
    fetcherPairs.map(({ source, fetcher }) => fetchWithTiming(source, symbol, fetcher))
  );

  // Log individual results
  for (const result of results) {
    if (result.price !== null) {
      logger.debug(`  ${result.source}: $${result.price.toFixed(4)}`);
    } else {
      logger.debug(`  ${result.source}: FAILED${result.error ? ` (${result.error})` : ""}`);
    }
  }

  // Filter successful fetches
  const successfulPrices = results
    .filter((r): r is FetchResult & { price: number } => r.price !== null)
    .map((r) => r.price);

  const successCount = successfulPrices.length;
  const failureCount = results.length - successCount;

  logger.debug(`Fetch results: ${successCount} success, ${failureCount} failed`);

  // Check minimum source requirement
  if (successCount < minSources) {
    logger.warn(
      `Insufficient sources for ${symbol}: got ${successCount}, need ${minSources}`
    );
    return null;
  }

  // Detect outliers
  const { valid: validPrices, outliers } = detectOutliers(successfulPrices);
  if (outliers.length > 0) {
    logger.warn(
      `Detected ${outliers.length} outlier(s) for ${symbol}: ${outliers.map((p) => p.toFixed(4)).join(", ")}`
    );
  }

  // Use valid prices if we still have enough, otherwise use all
  const pricesToUse = validPrices.length >= minSources ? validPrices : successfulPrices;

  // Calculate median price
  const medianPrice = calculateMedian(pricesToUse);

  // Calculate confidence score
  const confidence = calculateConfidence(pricesToUse, medianPrice);

  // Log aggregation result
  logAggregation(symbol, medianPrice, pricesToUse.length, confidence);

  return {
    price: medianPrice,
    sourceCount: pricesToUse.length,
    confidence,
    results,
    timestamp,
  };
}

/**
 * Calculate price deviation between two prices
 */
export function calculateDeviation(newPrice: number, oldPrice: number): number {
  if (oldPrice === 0) {
    return 1; // 100% deviation if no previous price
  }
  return Math.abs(newPrice - oldPrice) / oldPrice;
}

/**
 * Check if price update is needed based on deviation threshold
 */
export function shouldUpdatePrice(
  newPrice: number,
  lastPrice: number | null,
  threshold: number
): boolean {
  if (lastPrice === null) {
    return true; // Always update if no previous price
  }

  const deviation = calculateDeviation(newPrice, lastPrice);
  return deviation >= threshold;
}

export default fetchAggregatedPrice;