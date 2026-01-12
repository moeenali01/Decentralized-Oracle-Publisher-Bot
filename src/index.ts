/**
 * Oracle Publisher Bot - Main Entry Point
 *
 * Autonomous bot that fetches cryptocurrency prices from multiple sources,
 * aggregates them using median calculation, and submits to the Solana oracle program.
 */

import dotenv from "dotenv";
import { FeedConfig, FeedState, BotMetrics } from "./types";
import { loadConfig, validateKeypairFile, loadKeypair } from "./config";
import { fetchAggregatedPrice, shouldUpdatePrice, calculateDeviation } from "./aggregator";
import { OraclePublisher } from "./publisher";
import logger, { logStartup, logShutdown, logSkipped, setLogLevel } from "./logger";

// Load environment variables
dotenv.config();

// Global state
let isRunning = true;
let publisher: OraclePublisher | null = null;
const feedIntervals: Map<string, NodeJS.Timeout> = new Map();
const feedStates: Map<string, FeedState> = new Map();
let botMetrics: BotMetrics;

/**
 * Initialize bot metrics
 */
function initMetrics(): BotMetrics {
  return {
    startTime: Date.now(),
    totalFetches: 0,
    totalSubmissions: 0,
    totalFailures: 0,
    rpcLatency: 0,
    feeds: new Map(),
  };
}

/**
 * Initialize feed state
 */
function initFeedState(symbol: string): FeedState {
  return {
    symbol,
    lastPrice: null,
    lastSubmissionTs: null,
    lastSignature: null,
    failureCount: 0,
    totalSubmissions: 0,
    totalFailures: 0,
  };
}

/**
 * Process a single feed update
 */
async function processFeed(
  feed: FeedConfig,
  publisher: OraclePublisher
): Promise<void> {
  const state = feedStates.get(feed.symbol) || initFeedState(feed.symbol);
  feedStates.set(feed.symbol, state);

  botMetrics.totalFetches++;

  try {
    // Fetch aggregated price
    const aggregated = await fetchAggregatedPrice(
      feed.symbol,
      feed.sources,
      feed.minSources
    );

    if (!aggregated) {
      state.failureCount++;
      logger.warn(`Failed to get aggregated price for ${feed.symbol}`);
      return;
    }

    // Check if update is needed
    if (!shouldUpdatePrice(aggregated.price, state.lastPrice, feed.deviationThreshold)) {
      const deviation = state.lastPrice
        ? calculateDeviation(aggregated.price, state.lastPrice)
        : 0;
      logSkipped(feed.symbol, aggregated.price, state.lastPrice || 0, deviation);
      return;
    }

    // Submit price to blockchain
    const result = await publisher.submitPrice(
      feed.feedPda,
      feed.productPda,
      feed.submissionsPda,
      aggregated.price,
      feed.decimals,
      feed.symbol
    );

    if (result.success) {
      // Update state on success
      state.lastPrice = aggregated.price;
      state.lastSubmissionTs = Date.now();
      state.lastSignature = result.signature || null;
      state.failureCount = 0;
      state.totalSubmissions++;
      botMetrics.totalSubmissions++;
    } else {
      // Handle failure
      state.failureCount++;
      state.totalFailures++;
      botMetrics.totalFailures++;
      logger.error(`Submission failed for ${feed.symbol}: ${result.error}`);
    }
  } catch (error) {
    state.failureCount++;
    state.totalFailures++;
    botMetrics.totalFailures++;
    logger.error(`Error processing ${feed.symbol}: ${error}`);
  }
}

/**
 * Start feed update loop
 */
function startFeedLoop(feed: FeedConfig, publisher: OraclePublisher): void {
  logger.info(`Starting feed loop: ${feed.symbol} (every ${feed.updateIntervalSeconds}s)`);

  // Initialize state
  feedStates.set(feed.symbol, initFeedState(feed.symbol));

  // Run immediately
  processFeed(feed, publisher).catch((error) => {
    logger.error(`Initial fetch failed for ${feed.symbol}: ${error}`);
  });

  // Set up interval
  const interval = setInterval(() => {
    if (!isRunning) {
      clearInterval(interval);
      return;
    }
    processFeed(feed, publisher).catch((error) => {
      logger.error(`Feed loop error for ${feed.symbol}: ${error}`);
    });
  }, feed.updateIntervalSeconds * 1000);

  feedIntervals.set(feed.symbol, interval);
}

/**
 * Graceful shutdown handler
 */
async function shutdown(signal: string): Promise<void> {
  logger.info(`Received ${signal}, initiating graceful shutdown...`);
  isRunning = false;

  // Clear all intervals
  for (const [symbol, interval] of feedIntervals) {
    logger.debug(`Stopping feed loop: ${symbol}`);
    clearInterval(interval);
  }
  feedIntervals.clear();

  // Log shutdown metrics
  const uptime = (Date.now() - botMetrics.startTime) / 1000;
  logShutdown({
    uptime,
    totalSubmissions: botMetrics.totalSubmissions,
    totalFailures: botMetrics.totalFailures,
  });

  // Close publisher connection
  if (publisher) {
    await publisher.close();
  }

  // Exit
  process.exit(0);
}

/**
 * Main function
 */
async function main(): Promise<void> {
  try {
    // Initialize metrics
    botMetrics = initMetrics();

    // Load configuration
    const config = loadConfig();

    // Set log level
    setLogLevel(config.logLevel);

    // Validate keypair file
    validateKeypairFile(config.publisherKeypairPath);

    // Load keypair
    const keypairData = loadKeypair(config.publisherKeypairPath);

    // Create publisher instance
    publisher = new OraclePublisher(config.rpcUrl, config.programId, keypairData);

    // Log startup
    logStartup({
      programId: config.programId,
      rpcUrl: config.rpcUrl,
      feedCount: config.feeds.length,
      publisher: publisher.getPublicKeyString(),
    });

    // Validate balance
    const hasBalance = await publisher.validateBalance();
    if (!hasBalance) {
      logger.error("Insufficient SOL balance. Please fund your publisher wallet.");
      process.exit(1);
    }

    // Check registration
    const isRegistered = await publisher.checkRegistration();
    if (!isRegistered) {
      logger.warn(
        "Publisher not registered on-chain. Please register through the frontend first."
      );
      logger.warn("Continuing anyway - registration check may fail due to account structure.");
    }

    // Register shutdown handlers
    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));

    // Start feed loops
    for (const feed of config.feeds) {
      startFeedLoop(feed, publisher);
    }

    logger.info("Bot is running. Press Ctrl+C to stop.");

    // Keep process alive
    await new Promise<void>((resolve) => {
      const checkInterval = setInterval(() => {
        if (!isRunning) {
          clearInterval(checkInterval);
          resolve();
        }
      }, 1000);
    });
  } catch (error) {
    logger.error(`Fatal error: ${error}`);
    process.exit(1);
  }
}

// Run the bot
main().catch((error) => {
  console.error("Unhandled error:", error);
  process.exit(1);
});