/**
 * Logger Module
 *
 * Configures Winston logger with console and file transports.
 * Provides structured logging with timestamps, levels, and context.
 */

import winston from "winston";
import path from "path";
import fs from "fs";

// Ensure logs directory exists
const logsDir = path.join(process.cwd(), "logs");
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

// Custom log format
const customFormat = winston.format.combine(
  winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss.SSS" }),
  winston.format.errors({ stack: true }),
  winston.format.printf(({ level, message, timestamp, ...meta }) => {
    const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : "";
    return `[${timestamp}] [${level.toUpperCase().padEnd(5)}] ${message}${metaStr}`;
  })
);

// Console format with colors
const consoleFormat = winston.format.combine(
  winston.format.colorize({ all: true }),
  winston.format.timestamp({ format: "HH:mm:ss" }),
  winston.format.printf(({ level, message, timestamp, ...meta }) => {
    const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : "";
    return `[${timestamp}] ${level}: ${message}${metaStr}`;
  })
);

// Create logger instance
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || "info",
  format: customFormat,
  transports: [
    // Console transport
    new winston.transports.Console({
      format: consoleFormat,
    }),
    // File transport for all logs
    new winston.transports.File({
      filename: path.join(logsDir, "combined.log"),
      maxsize: 10 * 1024 * 1024, // 10MB
      maxFiles: 5,
      tailable: true,
    }),
    // File transport for errors only
    new winston.transports.File({
      filename: path.join(logsDir, "error.log"),
      level: "error",
      maxsize: 10 * 1024 * 1024,
      maxFiles: 5,
      tailable: true,
    }),
  ],
});

/**
 * Set the logging level dynamically
 */
export function setLogLevel(level: string): void {
  logger.level = level;
  logger.info(`Log level set to: ${level}`);
}

/**
 * Create a child logger with additional context
 */
export function createChildLogger(context: Record<string, unknown>): winston.Logger {
  return logger.child(context);
}

/**
 * Log a price fetch event
 */
export function logPriceFetch(
  symbol: string,
  source: string,
  price: number | null,
  duration: number
): void {
  if (price !== null) {
    logger.debug(`Price fetch: ${symbol} from ${source}`, {
      symbol,
      source,
      price: price.toFixed(8),
      durationMs: duration,
    });
  } else {
    logger.warn(`Price fetch failed: ${symbol} from ${source}`, {
      symbol,
      source,
      durationMs: duration,
    });
  }
}

/**
 * Log a price aggregation event
 */
export function logAggregation(
  symbol: string,
  price: number,
  sourceCount: number,
  confidence: number
): void {
  logger.info(`Aggregated price: ${symbol} = $${price.toFixed(4)}`, {
    symbol,
    price: price.toFixed(8),
    sources: sourceCount,
    confidence: confidence.toFixed(4),
  });
}

/**
 * Log a successful price submission
 */
export function logSubmission(
  symbol: string,
  price: number,
  signature: string,
  slot: number
): void {
  logger.info(`✅ Price submitted: ${symbol} = $${price.toFixed(4)}`, {
    symbol,
    price: price.toFixed(8),
    signature: signature.slice(0, 16) + "...",
    slot,
  });
}

/**
 * Log a skipped submission (price didn't change enough)
 */
export function logSkipped(
  symbol: string,
  currentPrice: number,
  lastPrice: number,
  deviation: number
): void {
  logger.debug(`Skipped submission: ${symbol} (deviation ${(deviation * 100).toFixed(4)}%)`, {
    symbol,
    currentPrice: currentPrice.toFixed(8),
    lastPrice: lastPrice.toFixed(8),
    deviationPercent: (deviation * 100).toFixed(4),
  });
}

/**
 * Log a submission error
 */
export function logSubmissionError(symbol: string, error: Error | string): void {
  const message = error instanceof Error ? error.message : error;
  logger.error(`❌ Submission failed: ${symbol}`, {
    symbol,
    error: message,
  });
}

/**
 * Log bot startup
 */
export function logStartup(config: {
  programId: string;
  rpcUrl: string;
  feedCount: number;
  publisher: string;
}): void {
  logger.info("═".repeat(60));
  logger.info("  Oracle Publisher Bot Starting");
  logger.info("═".repeat(60));
  logger.info(`  Program ID: ${config.programId}`);
  logger.info(`  RPC URL: ${config.rpcUrl}`);
  logger.info(`  Publisher: ${config.publisher}`);
  logger.info(`  Feeds: ${config.feedCount}`);
  logger.info("═".repeat(60));
}

/**
 * Log bot shutdown
 */
export function logShutdown(metrics: {
  uptime: number;
  totalSubmissions: number;
  totalFailures: number;
}): void {
  logger.info("═".repeat(60));
  logger.info("  Oracle Publisher Bot Shutting Down");
  logger.info("═".repeat(60));
  logger.info(`  Uptime: ${Math.floor(metrics.uptime / 60)} minutes`);
  logger.info(`  Total Submissions: ${metrics.totalSubmissions}`);
  logger.info(`  Total Failures: ${metrics.totalFailures}`);
  logger.info("═".repeat(60));
}

export default logger;