# Decentralized Oracle Publisher Bot

<div align="center">

**Autonomous Decentralized Price Feed Publisher for Solana Blockchain**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6.3-blue.svg)](https://www.typescriptlang.org/)
[![Solana](https://img.shields.io/badge/Solana-Web3.js-14F195.svg)](https://solana.com/)

*Reliable, efficient, and tested price oracle infrastructure*

</div>

---

## 📖 Table of Contents

- [Overview](#-overview)
- [Core Features](#-core-features)
- [Architecture](#-architecture)
- [Quick Start](#-quick-start)
- [Configuration Guide](#-configuration-guide)
- [Price Fetchers](#-price-fetchers)
- [Environment Variables](#-environment-variables)
- [Logs & Monitoring](#-logs--monitoring)
- [Advanced Usage](#-advanced-usage)
- [Troubleshooting](#-troubleshooting)

---

## 🌟 Overview

The **Oracle Publisher Bot** is an autonomous system designed to fetch cryptocurrency prices from multiple trusted data sources, aggregate them using statistical methods, and publish to the Solana blockchain. Built with TypeScript and leveraging industry-standard APIs, this bot ensures reliable, accurate, and timely price data for decentralized applications.

### Why This Bot?

- **🎯 Precision**: Median-based aggregation eliminates outliers and manipulation
- **⚡ Real-time**: Configurable update intervals as low as seconds
- **🛡️ Reliable**: Multi-source redundancy with automatic failover
- **📊 Transparent**: Comprehensive logging and monitoring capabilities
- **🔧 Extensible**: Easy to add custom price sources
- **🔐 Secure**: Non-custodial with local keypair management

---

## 🚀 Core Features

### 1. **Statistical Price Aggregation**

The bot employs sophisticated statistical methods to ensure price accuracy:

#### **Median Calculation**
Instead of simple averages, the bot uses **median** calculation to determine the final price. This is crucial because:
- **Eliminates outliers**: If one exchange has an anomalous price spike or error, it won't affect the median
- **Resistant to manipulation**: A single bad actor cannot skew the price
- **More stable**: Provides consistent pricing even during volatile market conditions

**Example:**
```
Sources: Binance ($2,000), Coinbase ($2,002), CoinGecko ($2,500)
Average: $2,167.33 ❌ (skewed by outlier)
Median: $2,002 ✅ (accurate market price)
```

#### **Outlier Detection (IQR Method)**
The bot automatically detects and filters statistical outliers using the Interquartile Range (IQR) method:
- Calculates Q1 (25th percentile) and Q3 (75th percentile)
- Determines valid range: [Q1 - 1.5×IQR, Q3 + 1.5×IQR]
- Excludes prices outside this range before calculating median
- Logs all detected outliers for transparency

#### **Confidence Scoring**
Every price submission includes a confidence score (0-1) based on:
- **Price variance** across sources (lower variance = higher confidence)
- **Standard deviation** from the median
- **Number of successful sources**

Formula: `confidence = exp(-coefficient_of_variation × 10)`

### 2. **Smart Update Logic**

The bot doesn't blindly submit every price. It uses intelligent triggers:

#### **Deviation-Based Updates**
- Only submits when price deviation exceeds configured threshold
- Example: With 0.1% threshold, price must change by $2 on a $2,000 asset
- Saves transaction fees and reduces blockchain bloat

#### **Time-Based Intervals**
- Configurable update intervals per feed (default: 60 seconds)
- Ensures regular updates even in stable markets
- Prevents stale data issues

### 3. **Multi-Source Redundancy**

The bot fetches prices from multiple sources in parallel:
- **Parallel fetching**: All sources queried simultaneously for speed
- **Configurable minimum sources**: Requires N successful fetches before submission
- **Automatic failover**: Continues operating if some sources fail
- **Individual timeouts**: Each source has independent timeout protection

### 4. **Robust Error Handling**

- **Automatic retries**: Failed transactions retry up to 3 times with exponential backoff
- **Circuit breaker pattern**: Temporary failures don't halt the entire bot
- **Graceful degradation**: Operates with reduced sources if some fail
- **Transaction confirmation**: Waits for blockchain confirmation before proceeding

### 5. **Comprehensive Monitoring**

- **Real-time console output**: Color-coded status messages
- **Structured file logging**: Machine-readable JSON logs
- **Metrics tracking**: Success rates, latencies, failure counts
- **Feed-level statistics**: Per-symbol performance tracking

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Oracle Publisher Bot                     │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌────────────┐  ┌────────────┐  ┌────────────┐           │
│  │  Binance   │  │  Coinbase  │  │ CoinGecko  │  ← Fetchers│
│  └──────┬─────┘  └──────┬─────┘  └──────┬─────┘           │
│         │                │                │                  │
│         └────────────────┼────────────────┘                  │
│                          ▼                                   │
│                  ┌───────────────┐                          │
│                  │  Aggregator   │  ← Median + Confidence   │
│                  │  - Median     │                          │
│                  │  - Outliers   │                          │
│                  │  - Confidence │                          │
│                  └───────┬───────┘                          │
│                          │                                   │
│                          ▼                                   │
│                  ┌───────────────┐                          │
│                  │   Publisher   │  ← Blockchain Submission │
│                  │  - Validation │                          │
│                  │  - Retry      │                          │
│                  │  - Confirm    │                          │
│                  └───────┬───────┘                          │
│                          │                                   │
└──────────────────────────┼───────────────────────────────────┘
                           ▼
                   ┌───────────────┐
                   │ Solana Oracle │
                   │    Program    │
                   └───────────────┘
```

---

## 🎯 Quick Start

### Prerequisites

- **Node.js** ≥ 18.0.0
- **npm** or **yarn**
- **Solana wallet** with SOL for transaction fees
- **Publisher registration** in the oracle program (one-time setup)

### Installation

```bash
# Clone the repository
git clone <your-repo-url>
cd oracle-publisher-bot

# Install dependencies
npm install

# Copy and configure environment variables
cp .env.example .env

# Edit .env with your settings
nano .env

# Copy and configure the bot
cp config.json.example config.json  # If template exists

# Edit config.json with your feeds
nano config.json
```

### Initial Setup

1. **Generate or Import Keypair**
   ```bash
   # Generate new keypair
   solana-keygen new --outfile ./keypair.json
   
   # Or copy existing keypair
   cp ~/.config/solana/id.json ./keypair.json
   ```

2. **Fund Your Wallet**
   ```bash
   # For devnet
   solana airdrop 2 $(solana-keygen pubkey ./keypair.json) --url devnet
   
   # For mainnet, transfer SOL to your wallet address
   solana-keygen pubkey ./keypair.json
   ```

3. **Register as Publisher**
   - Use the frontend/admin interface to register your wallet as a publisher
   - Pay the one-time registration fee
   - Wait for transaction confirmation

4. **Configure Feeds**
   - Edit `config.json` with your target price feeds
   - Set appropriate PDAs (provided by oracle program admin)
   - Configure data sources and update intervals

### Running the Bot

```bash
# Build TypeScript
npm run build

# Run in production
npm start

# Or run in development mode
npm run dev
```

### Verifying Operation

Look for these startup messages:
```
[HH:mm:ss] info: ═══════════════════════════════════════════
[HH:mm:ss] info:   Oracle Publisher Bot Starting
[HH:mm:ss] info: ═══════════════════════════════════════════
[HH:mm:ss] info:   Program ID: 2Fh3a7aogF75MxiwKf8iCoWXCkFdiDJAaqa3KUboq7j1
[HH:mm:ss] info:   RPC URL: https://api.devnet.solana.com
[HH:mm:ss] info:   Publisher: AbCd...XyZ9
[HH:mm:ss] info:   Feeds: 3
[HH:mm:ss] info: ═══════════════════════════════════════════
[HH:mm:ss] info: Bot is running. Press Ctrl+C to stop.
```

---

## ⚙️ Configuration Guide

The bot is configured through `config.json`. Here's a detailed breakdown of each field:

### Main Configuration Structure

```json
{
  "rpcUrl": "https://api.devnet.solana.com",
  "programId": "2Fh3a7aogF75MxiwKf8iCoWXCkFdiDJAaqa3KUboq7j1",
  "publisherKeypairPath": "./keypair.json",
  "logLevel": "info",
  "feeds": [ ... ]
}
```

### Configuration Fields Explained

#### `rpcUrl` (string, required)
**Description:** Solana RPC endpoint URL for blockchain communication

**Options:**
- Devnet: `https://api.devnet.solana.com`
- Mainnet: `https://api.mainnet-beta.solana.com`
- Custom RPC: Your private RPC provider (recommended for production)

**Recommendation:** Use a dedicated RPC provider (Helius, Alchemy, QuickNode) for better reliability and rate limits.

```json
"rpcUrl": "https://mainnet.helius-rpc.com/?api-key=YOUR_KEY"
```

---

#### `programId` (string, required)
**Description:** The on-chain address of the oracle smart contract

**How to get:** Provided by the oracle program administrator

**Format:** Base58 encoded Solana public key

```json
"programId": "2Fh3a7aogF75MxiwKf8iCoWXCkFdiDJAaqa3KUboq7j1"
```

---

#### `publisherKeypairPath` (string, required)
**Description:** File path to your publisher's Solana keypair

**Security Notes:**
- Keep this file secure and never commit to git
- Ensure file has restricted permissions (chmod 600)
- Backup this file securely

**Options:**
- Relative path: `"./keypair.json"`
- Absolute path: `"/home/user/.config/solana/publisher.json"`

---

#### `logLevel` (string, optional)
**Description:** Controls logging verbosity

**Options:**
- `"error"` - Only critical errors
- `"warn"` - Warnings and errors
- `"info"` - General information (recommended for production)
- `"debug"` - Detailed debugging information

**Default:** `"info"`

**When to use:**
- `info`: Normal operation, production
- `debug`: Development, troubleshooting
- `warn`: Production with minimal logs
- `error`: Only log failures

---

### Feed Configuration

Each feed in the `feeds` array represents a price pair to monitor and publish:

```json
{
  "symbol": "ETH/USD",
  "feedPda": "5yM6rcTybCLPiH3xVMH96qt9W3YYRL6VzUr1aCVjv7fm",
  "productPda": "BzYuzZxK4E7fQAyH3UsdL7CiTvUfX2Lx6EcefmfuHZmx",
  "submissionsPda": "FkDvPpS6tWVMZahHK5AynDyQJd9CYH68Jut9Rb7WdmJs",
  "updateIntervalSeconds": 60,
  "deviationThreshold": 0.001,
  "sources": ["coingecko", "coinbase"],
  "minSources": 2,
  "decimals": 8
}
```

#### Feed Fields Explained

##### `symbol` (string, required)
**Description:** Trading pair identifier

**Format:** `BASE/QUOTE` (e.g., `"ETH/USD"`, `"BTC/USD"`, `"SOL/USD"`)

**Must match:** The symbols expected by your price fetchers

---

##### `feedPda` (string, required)
**Description:** Program Derived Address for the price feed account

**How to get:** Generated by the oracle program during feed creation

**Purpose:** Where the aggregated price is stored on-chain

---

##### `productPda` (string, required)
**Description:** Program Derived Address for the product account

**How to get:** Generated by oracle program for each trading pair

**Purpose:** Stores metadata about the trading pair (symbol, decimals, etc.)

---

##### `submissionsPda` (string, required)
**Description:** Program Derived Address for the submissions account

**How to get:** Generated by oracle program for tracking publisher submissions

**Purpose:** Records all price submissions for this feed

---

##### `updateIntervalSeconds` (number, required)
**Description:** How often to check and potentially update the price (in seconds)

**Range:** 1 to 3600 (1 second to 1 hour)

**Recommendations:**
- High-volatility assets (BTC, ETH): `30-60` seconds
- Stable assets (USDC, USDT): `300-600` seconds
- Low-volume pairs: `120-300` seconds

**Considerations:**
- Lower intervals = higher RPC costs
- Lower intervals = faster price updates
- Balance between freshness and cost

```json
"updateIntervalSeconds": 60  // Check every minute
```

---

##### `deviationThreshold` (number, required)
**Description:** Minimum price change percentage to trigger an on-chain update

**Format:** Decimal (e.g., 0.001 = 0.1%, 0.01 = 1%)

**Purpose:** Prevents unnecessary transactions when price hasn't changed significantly

**Recommendations:**
- Liquid pairs (BTC/USD, ETH/USD): `0.001` (0.1%)
- Less liquid pairs: `0.005` (0.5%)
- Stable pairs (USDC/USD): `0.0001` (0.01%)

**Example:**
```json
"deviationThreshold": 0.001
// For ETH at $2,000:
// Submits if price moves to $1,998 (-0.1%) or $2,002 (+0.1%)
// Skips if price is $2,001.50 (-0.075%)
```

---

##### `sources` (array of strings, required)
**Description:** List of price fetchers to use for this feed

**Available sources:**
- `"binance"` - Binance Exchange
- `"coinbase"` - Coinbase Exchange
- `"coingecko"` - CoinGecko Aggregator

**Recommendations:**
- Use at least 2-3 sources for reliability
- Mix exchange APIs with aggregators
- More sources = higher confidence score

```json
"sources": ["binance", "coingecko", "coinbase"]
```

---

##### `minSources` (number, required)
**Description:** Minimum number of successful price fetches required to submit

**Purpose:** Ensures price reliability

**Recommendations:**
- For 2 sources: `minSources: 2` (require both)
- For 3 sources: `minSources: 2` (majority)
- For 4+ sources: `minSources: 3` (majority)

**Behavior:**
- If fewer than `minSources` succeed, bot skips submission
- Bot logs warning and retries on next interval

```json
"minSources": 2
// With sources: ["binance", "coinbase", "coingecko"]
// Submits if at least 2 of 3 sources return valid prices
```

---

##### `decimals` (number, optional)
**Description:** Number of decimal places for price precision

**Default:** `8`

**Common values:**
- `8` - Standard for most crypto (0.00000001 precision)
- `9` - Higher precision for SOL and low-price assets
- `6` - Lower precision for stablecoins

**On-chain storage:** Prices are stored as integers with this many decimal places

**Example:**
```json
"decimals": 8
// Price $2,123.45678901 → stored as 212345678901 (u128)
```

---

### Complete Configuration Example

```json
{
  "rpcUrl": "https://api.mainnet-beta.solana.com",
  "programId": "2Fh3a7aogF75MxiwKf8iCoWXCkFdiDJAaqa3KUboq7j1",
  "publisherKeypairPath": "./keypair.json",
  "logLevel": "info",
  "feeds": [
    {
      "symbol": "ETH/USD",
      "feedPda": "5yM6rcTybCLPiH3xVMH96qt9W3YYRL6VzUr1aCVjv7fm",
      "productPda": "BzYuzZxK4E7fQAyH3UsdL7CiTvUfX2Lx6EcefmfuHZmx",
      "submissionsPda": "FkDvPpS6tWVMZahHK5AynDyQJd9CYH68Jut9Rb7WdmJs",
      "updateIntervalSeconds": 60,
      "deviationThreshold": 0.001,
      "sources": ["coingecko", "coinbase"],
      "minSources": 2,
      "decimals": 8
    },
    {
      "symbol": "BTC/USD",
      "feedPda": "7qame5c8viHP2Hthxz1w3zQZ6UmUSse2Y7rtqP6Mvxdv",
      "productPda": "6hqQ69HW1bPdkipjtdn1gkQ7Fvv6pU52VGZcY8bA6aHz",
      "submissionsPda": "GBYztmf9Gc7jaEjHuDKNUMvAvuEyhrSkMRkSHzm5Fuc8",
      "updateIntervalSeconds": 60,
      "deviationThreshold": 0.001,
      "sources": ["binance", "coinbase"],
      "minSources": 2,
      "decimals": 8
    },
    {
      "symbol": "SOL/USD",
      "feedPda": "GNDuz5pYDuSMp428Evo2g6M1WHbJxB5XqnHjbyES3Tha",
      "productPda": "FWisgKz9R388tSVBktYbsZRia8iVKhrNvvKNN3xagkBy",
      "submissionsPda": "6kXMSt7EJaxf9aMfyboVosp9jPWDzXnHGCcjSPfk2ZCK",
      "updateIntervalSeconds": 60,
      "deviationThreshold": 0.00001,
      "sources": ["binance", "coingecko", "coinbase"],
      "minSources": 2,
      "decimals": 9
    }
  ]
}
```

---

## 💰 Price Fetchers

Price fetchers are modular components that retrieve price data from external sources. The bot includes three built-in fetchers and supports custom implementations.

### Built-in Fetchers

#### 1. **Binance Fetcher** (`binance`)

**API:** Binance Public REST API  
**Endpoint:** `https://api.binance.com/api/v3/ticker/price`  
**Rate Limit:** 1200 requests/minute  
**Timeout:** 5 seconds

**Supported Symbols:**
- ETH/USD, BTC/USD, SOL/USD
- LINK/USD, AVAX/USD, MATIC/USD
- DOT/USD, ATOM/USD, ARB/USD, OP/USD
- And more (see symbol mapping in code)

**Symbol Conversion:**
- `ETH/USD` → `ETHUSDT` (Binance uses USDT for USD pairs)
- `BTC/USD` → `BTCUSDT`

**Advantages:**
- High reliability and uptime
- Real-time exchange prices
- Low latency

**Configuration:**
```json
"sources": ["binance"]
```

---

#### 2. **Coinbase Fetcher** (`coinbase`)

**API:** Coinbase Public REST API  
**Endpoint:** `https://api.coinbase.com/v2/prices/{pair}/spot`  
**Rate Limit:** 10,000 requests/hour  
**Timeout:** 5 seconds

**Supported Symbols:**
- All major cryptocurrencies
- Direct USD pairs (no USDT conversion needed)
- Extensive coverage including DeFi tokens

**Symbol Conversion:**
- `ETH/USD` → `ETH-USD`
- `BTC/USD` → `BTC-USD`

**Advantages:**
- True USD pairs (not USDT)
- Reliable US-based exchange
- Good for regulatory compliance

**Configuration:**
```json
"sources": ["coinbase"]
```

---

#### 3. **CoinGecko Fetcher** (`coingecko`)

**API:** CoinGecko Public API v3  
**Endpoint:** `https://api.coingecko.com/api/v3/simple/price`  
**Rate Limit:** 10-50 calls/minute (varies)  
**Timeout:** 10 seconds (CoinGecko can be slower)

**Supported Symbols:**
- 10,000+ cryptocurrencies
- Comprehensive coverage including new/obscure tokens
- Aggregated prices from multiple exchanges

**Symbol Conversion:**
- `ETH/USD` → `ethereum` (coin ID)
- `BTC/USD` → `bitcoin`
- `SOL/USD` → `solana`

**Advantages:**
- Widest cryptocurrency coverage
- Aggregated pricing from multiple sources
- Good for long-tail assets

**Considerations:**
- Slower response times
- Lower rate limits on free tier
- Aggregated prices may lag slightly

**Configuration:**
```json
"sources": ["coingecko"]
```

---

### How Fetchers Work

1. **Parallel Execution:** All configured fetchers run simultaneously
2. **Symbol Mapping:** Each fetcher converts the oracle symbol to its format
3. **HTTP Request:** Fetcher makes REST API call with timeout
4. **Price Parsing:** Response is validated and price extracted
5. **Error Handling:** Failed fetches return `null`, don't block others
6. **Logging:** Each fetch is logged with source, price, and duration

**Example Flow:**
```
Symbol: "ETH/USD"
Sources: ["binance", "coinbase", "coingecko"]

Parallel Fetch:
├─ Binance:   ETHUSDT → $2,000.50 (142ms) ✅
├─ Coinbase:  ETH-USD → $2,001.20 (156ms) ✅
└─ CoinGecko: ethereum → $2,002.00 (487ms) ✅

Aggregation:
├─ Outlier Detection: None
├─ Median: $2,001.20
├─ Confidence: 0.9987
└─ Sources: 3/3
```

---

### Adding Custom Fetchers

You can easily add your own price sources:

#### Step 1: Create Fetcher File

Create a new file in `src/fetchers/` (e.g., `myexchange.ts`):

```typescript
/**
 * MyExchange Price Fetcher
 */
import axios from "axios";
import logger from "../logger";

const API_URL = "https://api.myexchange.com/v1/price";
const TIMEOUT = 5000;

// Symbol mapping
const SYMBOL_MAP: Record<string, string> = {
  "ETH/USD": "ETHUSD",
  "BTC/USD": "BTCUSD",
  // Add your mappings
};

export async function fetchMyExchangePrice(symbol: string): Promise<number | null> {
  try {
    // Convert symbol
    const exchangeSymbol = SYMBOL_MAP[symbol];
    if (!exchangeSymbol) {
      logger.warn(`MyExchange: Unknown symbol ${symbol}`);
      return null;
    }

    // Make API request
    const response = await axios.get(API_URL, {
      params: { symbol: exchangeSymbol },
      timeout: TIMEOUT,
    });

    // Parse and validate
    const price = parseFloat(response.data.price);
    if (isNaN(price) || price <= 0) {
      return null;
    }

    logger.debug(`MyExchange: ${symbol} = $${price.toFixed(4)}`);
    return price;
  } catch (error) {
    logger.error(`MyExchange fetch failed: ${error}`);
    return null;
  }
}
```

#### Step 2: Register Fetcher

Add to `src/fetchers/index.ts`:

```typescript
import { fetchMyExchangePrice } from "./myexchange";

export { fetchMyExchangePrice } from "./myexchange";

const fetcherRegistry: Map<string, FetcherEntry> = new Map([
  // ... existing fetchers
  [
    "myexchange",
    {
      name: "MyExchange",
      fetcher: fetchMyExchangePrice,
      enabled: true,
    },
  ],
]);
```

#### Step 3: Configure in config.json

```json
{
  "symbol": "ETH/USD",
  "sources": ["binance", "coinbase", "myexchange"],
  "minSources": 2
}
```

#### Step 4: Rebuild and Run

```bash
npm run build
npm start
```

### Fetcher Best Practices

1. **Always use timeouts** - Prevent hanging requests
2. **Validate responses** - Check for null, NaN, negative prices
3. **Map symbols correctly** - Each exchange uses different formats
4. **Log appropriately** - Use debug level for success, warn for failures
5. **Handle errors gracefully** - Return `null` on error, don't throw
6. **Respect rate limits** - Add delays or caching if needed
7. **Document supported pairs** - List which symbols work

---

## 🔐 Environment Variables

The bot supports configuration via environment variables, which override `config.json` settings.

### `.env` File Setup

Create a `.env` file in the project root:

```bash
cp .env.example .env
nano .env
```

### Available Variables

#### `RPC_URL`
**Description:** Solana RPC endpoint  
**Default:** `https://api.devnet.solana.com`  
**Overrides:** `config.json → rpcUrl`

```env
RPC_URL=https://api.mainnet-beta.solana.com
```

**When to use environment variable:**
- Different RPC per environment (dev/staging/prod)
- Rotating RPC providers
- API keys in RPC URL (keep secret)

---

#### `PROGRAM_ID`
**Description:** Oracle program address  
**Required:** Yes (either here or in config.json)  
**Overrides:** `config.json → programId`

```env
PROGRAM_ID=2Fh3a7aogF75MxiwKf8iCoWXCkFdiDJAaqa3KUboq7j1
```

**When to use:**
- Multiple deployments (devnet vs mainnet)
- Program upgrades

---

#### `KEYPAIR_PATH`
**Description:** Path to publisher keypair  
**Default:** `./keypair.json`  
**Overrides:** `config.json → publisherKeypairPath`

```env
KEYPAIR_PATH=/secure/path/to/publisher.json
```

**Security notes:**
- Use absolute paths in production
- Never commit keypairs to git
- Use secure file permissions (chmod 600)

---

#### `CONFIG_PATH`
**Description:** Path to configuration file  
**Default:** `./config.json`

```env
CONFIG_PATH=/etc/oracle-bot/production.json
```

**When to use:**
- Multiple environments
- Centralized config management
- Docker/container deployments

---

#### `LOG_LEVEL`
**Description:** Logging verbosity  
**Default:** `info`  
**Options:** `error`, `warn`, `info`, `debug`  
**Overrides:** `config.json → logLevel`

```env
LOG_LEVEL=debug
```

**Usage by environment:**
```env
# Development
LOG_LEVEL=debug

# Staging
LOG_LEVEL=info

# Production
LOG_LEVEL=warn
```

---

### Complete .env Example

```env
# Solana Configuration
RPC_URL=https://api.mainnet-beta.solana.com
PROGRAM_ID=2Fh3a7aogF75MxiwKf8iCoWXCkFdiDJAaqa3KUboq7j1

# Publisher Credentials
KEYPAIR_PATH=/secure/publisher-keypair.json

# Bot Configuration
CONFIG_PATH=./config.production.json
LOG_LEVEL=info
```

---

### Environment Priority

Configuration is loaded in this order (later overrides earlier):

1. **Default values** (hardcoded in code)
2. **config.json** file
3. **Environment variables** (.env or system)
4. **Command-line arguments** (if implemented)

**Example:**
```json
// config.json
{
  "rpcUrl": "https://api.devnet.solana.com",
  "logLevel": "info"
}
```

```env
# .env
RPC_URL=https://api.mainnet-beta.solana.com
```

**Result:** Bot uses mainnet RPC (from .env) and info log level (from config.json)

---

### Production Deployment Tips

1. **Use system environment variables** instead of .env file
2. **Store secrets in secure vaults** (AWS Secrets Manager, HashiCorp Vault)
3. **Use different configs per environment**
4. **Validate all required variables at startup**

```bash
# Production deployment example
export RPC_URL="https://mainnet.helius-rpc.com/?api-key=secret"
export PROGRAM_ID="..."
export KEYPAIR_PATH="/secure/keypair.json"
export LOG_LEVEL="warn"

npm start
```

---

## 📊 Logs & Monitoring

The bot provides comprehensive logging for monitoring, debugging, and auditing.

### Log Locations

```
oracle-publisher-bot/
└── logs/
    ├── combined.log   # All log levels
    └── error.log      # Errors only
```

### Log Rotation

- **Max file size:** 10 MB per file
- **Max files:** 5 (rotates oldest)
- **Total storage:** ~50 MB per log type
- **Format:** Line-delimited JSON (machine-readable)

---

### Log Levels

#### Error (`error`)
Critical failures that require attention

**Examples:**
```
[2026-01-12 14:32:15.234] [ERROR] Fatal error: Configuration file not found
[2026-01-12 14:45:22.111] [ERROR] ❌ Submission failed: ETH/USD {"error":"Insufficient balance"}
```

**When logged:**
- Configuration errors
- Transaction failures
- RPC connection errors
- Keypair loading failures

---

#### Warning (`warn`)
Non-critical issues that may need attention

**Examples:**
```
[2026-01-12 14:33:01.567] [WARN ] Insufficient sources for BTC/USD: got 1, need 2
[2026-01-12 14:34:12.890] [WARN ] Binance: Request timeout for SOL/USD (5001ms)
[2026-01-12 14:35:45.123] [WARN ] Detected 1 outlier(s) for ETH/USD: 2500.0000
```

**When logged:**
- Price fetch failures
- Insufficient data sources
- Outlier detection
- Rate limiting

---

#### Info (`info`)
General operational information

**Examples:**
```
[2026-01-12 14:30:00.000] [INFO ] ════════════════════════════════════════
[2026-01-12 14:30:00.001] [INFO ]   Oracle Publisher Bot Starting
[2026-01-12 14:30:00.002] [INFO ] ════════════════════════════════════════
[2026-01-12 14:30:00.123] [INFO ] Starting feed loop: ETH/USD (every 60s)
[2026-01-12 14:31:15.456] [INFO ] Aggregated price: ETH/USD = $2001.2340
[2026-01-12 14:31:16.789] [INFO ] ✅ Price submitted: ETH/USD = $2001.2340
```

**When logged:**
- Bot startup/shutdown
- Configuration loading
- Price aggregation
- Successful submissions
- Feed loop starts

---

#### Debug (`debug`)
Detailed information for troubleshooting

**Examples:**
```
[14:31:15] debug: Fetching ETH/USD from 3 sources
[14:31:15] debug:   binance: $2000.5000
[14:31:15] debug:   coinbase: $2001.2000
[14:31:15] debug:   coingecko: $2002.0000
[14:31:15] debug: Fetch results: 3 success, 0 failed
[14:31:15] debug: Publisher balance: 1.2500 SOL
```

**When logged:**
- Individual price fetches
- Fetch timing and results
- PDA derivations
- Balance checks
- Skip decisions

---

### Log Formats

#### Console Output (Human-Readable)
```
[HH:mm:ss] level: message {"key":"value"}
```

**Features:**
- Color-coded by level (red=error, yellow=warn, blue=info)
- Timestamp in local time
- Structured metadata as JSON

#### File Output (Machine-Readable)
```json
[2026-01-12 14:31:15.456] [INFO ] Aggregated price: ETH/USD = $2001.2340 {"symbol":"ETH/USD","price":"2001.23400000","sources":3,"confidence":"0.9987"}
```

**Features:**
- Full timestamp with milliseconds
- Structured metadata
- Easy to parse for log analysis tools

---

### Understanding Log Messages

#### Startup Sequence

```
[14:30:00] info: Loading configuration from: /path/to/config.json
[14:30:00] info: Configuration loaded successfully with 3 feeds
[14:30:00] info: Publisher initialized: 9xQe...mB3z
[14:30:00] info: ════════════════════════════════════════
[14:30:00] info:   Oracle Publisher Bot Starting
[14:30:00] info: ════════════════════════════════════════
[14:30:00] info:   Program ID: 2Fh3a7aogF75MxiwKf8iCoWXCkFdiDJAaqa3KUboq7j1
[14:30:00] info:   RPC URL: https://api.devnet.solana.com
[14:30:00] info:   Publisher: 9xQeYvHBJx...mB3z
[14:30:00] info:   Feeds: 3
[14:30:00] info: ════════════════════════════════════════
[14:30:00] debug: Publisher balance: 1.5000 SOL
[14:30:01] info: Starting feed loop: ETH/USD (every 60s)
[14:30:01] info: Starting feed loop: BTC/USD (every 60s)
[14:30:01] info: Starting feed loop: SOL/USD (every 60s)
[14:30:01] info: Bot is running. Press Ctrl+C to stop.
```

---

#### Price Fetch Cycle

```
# Fetching prices
[14:31:00] debug: Fetching ETH/USD from 3 sources
[14:31:00] debug:   binance: $2000.5000
[14:31:00] debug:   coinbase: $2001.2000
[14:31:00] debug:   coingecko: $2002.0000
[14:31:00] debug: Fetch results: 3 success, 0 failed

# Aggregation
[14:31:00] info: Aggregated price: ETH/USD = $2001.2000
         {"symbol":"ETH/USD","price":"2001.20000000","sources":3,"confidence":"0.9987"}

# Submission (if deviation threshold met)
[14:31:01] info: ✅ Price submitted: ETH/USD = $2001.2000
         {"symbol":"ETH/USD","price":"2001.20000000","signature":"5Kq7...jW8","slot":123456}
```

---

#### Price Skip (No Significant Change)

```
[14:32:00] debug: Fetching ETH/USD from 3 sources
[14:32:00] debug:   binance: $2001.3000
[14:32:00] debug:   coinbase: $2001.4000
[14:32:00] debug:   coingecko: $2001.5000
[14:32:00] info: Aggregated price: ETH/USD = $2001.4000
[14:32:00] debug: Skipped submission: ETH/USD (deviation 0.0100%)
         {"currentPrice":"2001.40000000","lastPrice":"2001.20000000","deviationPercent":"0.0100"}
```

**Why skipped:** Deviation (0.01%) less than threshold (0.1%)

---

#### Partial Source Failure

```
[14:33:00] debug: Fetching BTC/USD from 2 sources
[14:33:00] debug:   binance: $45123.5000
[14:33:00] debug:   coinbase: FAILED (Request timeout)
[14:33:00] debug: Fetch results: 1 success, 1 failed
[14:33:00] warn: Insufficient sources for BTC/USD: got 1, need 2
```

**Behavior:** Skips submission, retries on next interval

---

#### Complete Source Failure

```
[14:34:00] debug: Fetching SOL/USD from 3 sources
[14:34:00] debug:   binance: FAILED (ECONNREFUSED)
[14:34:00] debug:   coingecko: FAILED (Request timeout)
[14:34:00] debug:   coinbase: FAILED (429 Too Many Requests)
[14:34:00] debug: Fetch results: 0 success, 3 failed
[14:34:00] error: No valid fetchers for SOL/USD
```

**Possible causes:**
- Network connectivity issues
- API rate limiting
- Service outages

---

#### Transaction Failure

```
[14:35:00] info: Aggregated price: ETH/USD = $2010.5000
[14:35:01] error: ❌ Submission failed: ETH/USD
         {"error":"Simulation failed: Insufficient funds"}
```

**Common errors:**
- "Insufficient funds" → Need more SOL
- "Transaction timeout" → RPC congestion
- "Invalid signature" → Keypair issues

---

#### Graceful Shutdown

```
[14:40:00] info: Received SIGINT, initiating graceful shutdown...
[14:40:00] debug: Stopping feed loop: ETH/USD
[14:40:00] debug: Stopping feed loop: BTC/USD
[14:40:00] debug: Stopping feed loop: SOL/USD
[14:40:01] info: ════════════════════════════════════════
[14:40:01] info:   Oracle Publisher Bot Shutting Down
[14:40:01] info: ════════════════════════════════════════
[14:40:01] info:   Uptime: 10 minutes
[14:40:01] info:   Total Submissions: 27
[14:40:01] info:   Total Failures: 1
[14:40:01] info: ════════════════════════════════════════
```

---

### Monitoring Strategies

#### 1. Real-time Console Monitoring

Watch logs in real-time:
```bash
npm start

# Or with verbose output
LOG_LEVEL=debug npm start
```

---

#### 2. File-based Monitoring

Tail logs:
```bash
# All logs
tail -f logs/combined.log

# Errors only
tail -f logs/error.log

# With grep for specific symbol
tail -f logs/combined.log | grep "ETH/USD"
```

---

#### 3. Log Analysis

Parse JSON logs:
```bash
# Count successful submissions
grep "Price submitted" logs/combined.log | wc -l

# Extract all errors
grep "ERROR" logs/combined.log > errors.log

# Find failed sources
grep "FAILED" logs/combined.log | grep -oP 'source":"[^"]+' | sort | uniq -c
```

---

#### 4. Alerting Setup

Create monitoring script:
```bash
#!/bin/bash
# alert-monitor.sh

ERROR_COUNT=$(grep "ERROR" logs/combined.log | tail -100 | wc -l)

if [ $ERROR_COUNT -gt 10 ]; then
  echo "High error rate detected: $ERROR_COUNT errors in last 100 lines"
  # Send alert (email, Slack, PagerDuty, etc.)
fi
```

---

#### 5. Metrics Dashboard

Extract metrics from logs:
```bash
# Submission success rate
TOTAL=$(grep -c "Aggregated price" logs/combined.log)
SUCCESS=$(grep -c "Price submitted" logs/combined.log)
echo "Success rate: $((SUCCESS * 100 / TOTAL))%"

# Average confidence score
grep "confidence" logs/combined.log | \
  grep -oP 'confidence":"[0-9.]+' | \
  cut -d'"' -f3 | \
  awk '{sum+=$1; count++} END {print sum/count}'
```

---

### Log Maintenance

#### Manual Cleanup
```bash
# Remove old logs
rm logs/*.log

# Archive logs
tar -czf logs-$(date +%Y%m%d).tar.gz logs/
```

#### Automated Rotation

Logs automatically rotate at 10MB. Configure in [src/logger.ts](src/logger.ts#L50-L52):

```typescript
maxsize: 10 * 1024 * 1024,  // 10MB
maxFiles: 5,                 // Keep 5 rotations
```

---

## 🔧 Advanced Usage

### Running Multiple Instances

Run separate instances for different feeds or networks:

```bash
# Terminal 1: Mainnet instance
RPC_URL="https://api.mainnet-beta.solana.com" \
CONFIG_PATH="./config.mainnet.json" \
npm start

# Terminal 2: Devnet instance
RPC_URL="https://api.devnet.solana.com" \
CONFIG_PATH="./config.devnet.json" \
npm start
```

---

### Docker Deployment

Create `Dockerfile`:

```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .
RUN npm run build

CMD ["npm", "start"]
```

Run with Docker:

```bash
docker build -t oracle-bot .

docker run -d \
  --name oracle-bot \
  -v $(pwd)/keypair.json:/app/keypair.json:ro \
  -v $(pwd)/config.json:/app/config.json:ro \
  -v $(pwd)/logs:/app/logs \
  -e LOG_LEVEL=info \
  oracle-bot
```

---

### Systemd Service (Linux)

Create `/etc/systemd/system/oracle-bot.service`:

```ini
[Unit]
Description=Oracle Publisher Bot
After=network.target

[Service]
Type=simple
User=oracle
WorkingDirectory=/opt/oracle-bot
ExecStart=/usr/bin/npm start
Restart=always
RestartSec=10
StandardOutput=journal
StandardError=journal

Environment=NODE_ENV=production
Environment=LOG_LEVEL=info

[Install]
WantedBy=multi-user.target
```

Manage service:

```bash
sudo systemctl enable oracle-bot
sudo systemctl start oracle-bot
sudo systemctl status oracle-bot
sudo journalctl -u oracle-bot -f
```

---

### Process Manager (PM2)

```bash
npm install -g pm2

# Start with PM2
pm2 start npm --name oracle-bot -- start

# Monitor
pm2 monit

# Logs
pm2 logs oracle-bot

# Auto-restart on reboot
pm2 startup
pm2 save
```

---

## 🐛 Troubleshooting

### Common Issues

#### 1. "Configuration file not found"

**Cause:** Missing config.json file

**Solution:**
```bash
cp config.json.example config.json
nano config.json
```

---

#### 2. "Insufficient SOL balance"

**Cause:** Publisher wallet has less than 0.01 SOL

**Solution:**
```bash
# Check balance
solana balance $(solana-keygen pubkey ./keypair.json)

# Fund wallet (devnet)
solana airdrop 2 $(solana-keygen pubkey ./keypair.json) --url devnet

# Or transfer SOL to this address (mainnet)
```

---

#### 3. "Publisher not registered on-chain"

**Cause:** Wallet not registered as publisher in oracle program

**Solution:**
- Use frontend/admin interface to register
- Pay registration fee
- Wait for confirmation

---

#### 4. "Insufficient sources for [SYMBOL]"

**Cause:** Not enough price sources returned valid data

**Solutions:**
1. Check network connectivity
2. Verify API availability (visit API URLs in browser)
3. Review source configuration in config.json
4. Lower `minSources` requirement (not recommended)
5. Add more sources to `sources` array

---

#### 5. Price fetch timeouts

**Cause:** API requests taking too long

**Solutions:**
- Check internet connection
- Try different RPC provider
- Increase timeout in fetcher files
- Remove slow sources

---

#### 6. Transaction simulation failed

**Possible causes:**
- Incorrect PDAs in config.json
- Program account not initialized
- Insufficient funds
- Wrong program ID

**Debug steps:**
```bash
# Verify program ID
solana account <PROGRAM_ID>

# Check feed PDA
solana account <FEED_PDA>

# Review logs
grep "ERROR" logs/error.log
```

---

### Getting Help

1. **Check logs:** `logs/error.log` and `logs/combined.log`
2. **Enable debug logging:** `LOG_LEVEL=debug npm start`
3. **Verify configuration:** Double-check all PDAs and settings
4. **Test manually:** Try fetching prices manually with curl
5. **Check blockchain:** Verify accounts exist on-chain


---

## 🙏 Acknowledgments

Built with:
- **Solana Web3.js** - Blockchain interaction
- **Anchor** - Solana program framework
- **Winston** - Logging
- **Axios** - HTTP requests
- **TypeScript** - Type safety


---

**Happy Publishing! 🚀**
