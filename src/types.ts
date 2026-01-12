/**
 * Type Definitions for Oracle Publisher Bot
 */

// ============================================================================
// CONFIGURATION TYPES
// ============================================================================

/**
 * Feed configuration for a single price feed
 */
export interface FeedConfig {
  /** Trading pair symbol (e.g., "ETH/USD") */
  symbol: string;
  /** Price feed PDA address */
  feedPda: string;
  /** Product PDA address */
  productPda: string;
  /** Submissions PDA address */
  submissionsPda: string;
  /** Update interval in seconds */
  updateIntervalSeconds: number;
  /** Minimum price deviation to trigger update (e.g., 0.001 = 0.1%) */
  deviationThreshold: number;
  /** Data sources to fetch from */
  sources: string[];
  /** Minimum successful sources required */
  minSources: number;
  /** Price decimals (typically 8) */
  decimals: number;
}

/**
 * Main bot configuration
 */
export interface BotConfig {
  /** Solana RPC URL */
  rpcUrl: string;
  /** Oracle program ID */
  programId: string;
  /** Path to publisher keypair JSON */
  publisherKeypairPath: string;
  /** Logging level */
  logLevel: "error" | "warn" | "info" | "debug";
  /** Health check HTTP port (optional) */
  healthCheckPort?: number;
  /** Feed configurations */
  feeds: FeedConfig[];
}

// ============================================================================
// PRICE DATA TYPES
// ============================================================================

/**
 * Result from a single price fetcher
 */
export interface FetchResult {
  /** Data source name */
  source: string;
  /** Fetched price (null if failed) */
  price: number | null;
  /** Fetch timestamp */
  timestamp: number;
  /** Error message if failed */
  error?: string;
}

/**
 * Aggregated price result
 */
export interface AggregatedPrice {
  /** Median price */
  price: number;
  /** Number of successful sources */
  sourceCount: number;
  /** Confidence score (0-1 based on variance) */
  confidence: number;
  /** All individual fetch results */
  results: FetchResult[];
  /** Timestamp of aggregation */
  timestamp: number;
}

/**
 * Price submission result
 */
export interface SubmissionResult {
  /** Whether submission was successful */
  success: boolean;
  /** Transaction signature (if successful) */
  signature?: string;
  /** Error message (if failed) */
  error?: string;
  /** Slot of confirmed transaction */
  slot?: number;
}

// ============================================================================
// PUBLISHER TYPES
// ============================================================================

/**
 * Publisher account data from blockchain
 */
export interface PublisherAccount {
  /** Publisher authority public key */
  authority: string;
  /** Staked amount in lamports */
  stakedAmount: bigint;
  /** Publisher status */
  status: PublisherStatus;
  /** Last update timestamp */
  lastUpdateTs: number;
  /** Total updates submitted */
  totalUpdates: number;
}

/**
 * Publisher status enum
 */
export enum PublisherStatus {
  Inactive = 0,
  Active = 1,
  Unstaking = 2,
}

// ============================================================================
// BOT STATE TYPES
// ============================================================================

/**
 * State for a single feed in the bot
 */
export interface FeedState {
  /** Feed symbol */
  symbol: string;
  /** Last submitted price */
  lastPrice: number | null;
  /** Last submission timestamp */
  lastSubmissionTs: number | null;
  /** Last submission signature */
  lastSignature: string | null;
  /** Consecutive failure count */
  failureCount: number;
  /** Total submissions */
  totalSubmissions: number;
  /** Total failures */
  totalFailures: number;
}

/**
 * Overall bot metrics
 */
export interface BotMetrics {
  /** Bot start time */
  startTime: number;
  /** Total price fetches */
  totalFetches: number;
  /** Total submissions */
  totalSubmissions: number;
  /** Total failures */
  totalFailures: number;
  /** Current RPC latency (ms) */
  rpcLatency: number;
  /** Per-feed states */
  feeds: Map<string, FeedState>;
}

// ============================================================================
// API RESPONSE TYPES
// ============================================================================

/**
 * Binance API response
 */
export interface BinanceTickerResponse {
  symbol: string;
  price: string;
}

/**
 * CoinGecko API response
 */
export interface CoinGeckoResponse {
  [coinId: string]: {
    usd: number;
  };
}

/**
 * Coinbase API response
 */
export interface CoinbaseResponse {
  data: {
    base: string;
    currency: string;
    amount: string;
  };
}

// ============================================================================
// FETCHER INTERFACE
// ============================================================================

/**
 * Price fetcher function signature
 */
export type PriceFetcher = (symbol: string) => Promise<number | null>;

/**
 * Fetcher registry entry
 */
export interface FetcherEntry {
  name: string;
  fetcher: PriceFetcher;
  enabled: boolean;
}