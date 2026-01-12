/**
 * Configuration Module
 *
 * Loads and validates bot configuration from JSON file and environment variables.
 */

import fs from "fs";
import path from "path";
import { BotConfig, FeedConfig } from "./types";
import logger from "./logger";

// Default configuration values
const DEFAULTS = {
  rpcUrl: "https://api.devnet.solana.com",
  logLevel: "info" as const,
  updateIntervalSeconds: 60,
  deviationThreshold: 0.001,
  minSources: 2,
  decimals: 8,
};

/**
 * Load configuration from file
 */
export function loadConfig(configPath?: string): BotConfig {
  // Determine config file path
  const filePath = configPath || process.env.CONFIG_PATH || "./config.json";
  const absolutePath = path.resolve(filePath);

  logger.info(`Loading configuration from: ${absolutePath}`);

  // Check if file exists
  if (!fs.existsSync(absolutePath)) {
    throw new Error(
      `Configuration file not found: ${absolutePath}\n` +
        `Please copy config.json.template to config.json and configure it.`
    );
  }

  // Read and parse configuration
  let rawConfig: unknown;
  try {
    const fileContent = fs.readFileSync(absolutePath, "utf-8");
    rawConfig = JSON.parse(fileContent);
  } catch (error) {
    throw new Error(`Failed to parse configuration file: ${error}`);
  }

  // Validate and merge with defaults
  const config = validateConfig(rawConfig as Record<string, unknown>);

  // Override with environment variables if present
  if (process.env.RPC_URL) {
    config.rpcUrl = process.env.RPC_URL;
  }
  if (process.env.PROGRAM_ID) {
    config.programId = process.env.PROGRAM_ID;
  }
  if (process.env.KEYPAIR_PATH) {
    config.publisherKeypairPath = process.env.KEYPAIR_PATH;
  }
  if (process.env.LOG_LEVEL) {
    config.logLevel = process.env.LOG_LEVEL as BotConfig["logLevel"];
  }

  logger.info(`Configuration loaded successfully with ${config.feeds.length} feeds`);

  return config;
}

/**
 * Validate configuration object
 */
function validateConfig(raw: Record<string, unknown>): BotConfig {
  const errors: string[] = [];

  // Validate required fields
  if (!raw.programId || typeof raw.programId !== "string") {
    errors.push("programId is required and must be a string");
  }

  if (!raw.publisherKeypairPath || typeof raw.publisherKeypairPath !== "string") {
    errors.push("publisherKeypairPath is required and must be a string");
  }

  if (!raw.feeds || !Array.isArray(raw.feeds) || raw.feeds.length === 0) {
    errors.push("feeds is required and must be a non-empty array");
  }

  // Validate each feed
  const feeds: FeedConfig[] = [];
  if (Array.isArray(raw.feeds)) {
    raw.feeds.forEach((feed: unknown, index: number) => {
      const feedErrors = validateFeedConfig(feed as Record<string, unknown>, index);
      if (feedErrors.length > 0) {
        errors.push(...feedErrors);
      } else {
        feeds.push(normalizeFeedConfig(feed as Record<string, unknown>));
      }
    });
  }

  // Throw if there are validation errors
  if (errors.length > 0) {
    throw new Error(`Configuration validation failed:\n  - ${errors.join("\n  - ")}`);
  }

  // Build validated config
  const config: BotConfig = {
    rpcUrl: (raw.rpcUrl as string) || DEFAULTS.rpcUrl,
    programId: raw.programId as string,
    publisherKeypairPath: raw.publisherKeypairPath as string,
    logLevel: ((raw.logLevel as string) || DEFAULTS.logLevel) as BotConfig["logLevel"],
    healthCheckPort: raw.healthCheckPort as number | undefined,
    feeds,
  };

  return config;
}

/**
 * Validate a single feed configuration
 */
function validateFeedConfig(feed: Record<string, unknown>, index: number): string[] {
  const errors: string[] = [];
  const prefix = `feeds[${index}]`;

  if (!feed.symbol || typeof feed.symbol !== "string") {
    errors.push(`${prefix}.symbol is required and must be a string`);
  }

  if (!feed.feedPda || typeof feed.feedPda !== "string") {
    errors.push(`${prefix}.feedPda is required and must be a string`);
  }

  if (!feed.productPda || typeof feed.productPda !== "string") {
    errors.push(`${prefix}.productPda is required and must be a string`);
  }

  if (!feed.submissionsPda || typeof feed.submissionsPda !== "string") {
    errors.push(`${prefix}.submissionsPda is required and must be a string`);
  }

  if (!feed.sources || !Array.isArray(feed.sources) || feed.sources.length === 0) {
    errors.push(`${prefix}.sources is required and must be a non-empty array`);
  }

  return errors;
}

/**
 * Normalize feed configuration with defaults
 */
function normalizeFeedConfig(feed: Record<string, unknown>): FeedConfig {
  return {
    symbol: feed.symbol as string,
    feedPda: feed.feedPda as string,
    productPda: feed.productPda as string,
    submissionsPda: feed.submissionsPda as string,
    updateIntervalSeconds:
      (feed.updateIntervalSeconds as number) || DEFAULTS.updateIntervalSeconds,
    deviationThreshold: (feed.deviationThreshold as number) || DEFAULTS.deviationThreshold,
    sources: feed.sources as string[],
    minSources: (feed.minSources as number) || DEFAULTS.minSources,
    decimals: (feed.decimals as number) || DEFAULTS.decimals,
  };
}

/**
 * Validate keypair file exists and is readable
 */
export function validateKeypairFile(keypairPath: string): void {
  const absolutePath = path.resolve(keypairPath);

  if (!fs.existsSync(absolutePath)) {
    throw new Error(
      `Keypair file not found: ${absolutePath}\n` +
        `Generate one with: solana-keygen new -o ${keypairPath}`
    );
  }

  try {
    const content = fs.readFileSync(absolutePath, "utf-8");
    const keypair = JSON.parse(content);
    if (!Array.isArray(keypair) || keypair.length !== 64) {
      throw new Error("Invalid keypair format");
    }
  } catch (error) {
    throw new Error(`Invalid keypair file: ${error}`);
  }

  logger.debug(`Keypair file validated: ${absolutePath}`);
}

/**
 * Load keypair from file
 */
export function loadKeypair(keypairPath: string): Uint8Array {
  const absolutePath = path.resolve(keypairPath);
  const content = fs.readFileSync(absolutePath, "utf-8");
  const keypairArray = JSON.parse(content);
  return Uint8Array.from(keypairArray);
}

export default loadConfig;