/**
 * Oracle Publisher Module
 *
 * Handles all Solana blockchain interactions for price submissions.
 * Implements retry logic, error handling, and transaction management.
 */

import {
  Connection,
  Keypair,
  PublicKey,
  Transaction,
  TransactionInstruction,
  sendAndConfirmTransaction,
  SystemProgram,
  LAMPORTS_PER_SOL,
} from "@solana/web3.js";
import { AnchorProvider, Program, BN, Idl } from "@coral-xyz/anchor";
import { SubmissionResult, PublisherStatus } from "./types";
import logger, { logSubmission, logSubmissionError } from "./logger";

// PDA Seeds (must match smart contract)
const PUBLISHER_SEED = "publisher";
const PRICE_FEED_SEED = "price_feed";
const SUBMISSIONS_SEED = "submissions";
const ESCROW_SEED = "escrow";
const PRODUCT_SEED = "product";

// Retry configuration
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;
const CONFIRMATION_COMMITMENT = "confirmed";

// Minimum SOL balance for transactions
const MIN_BALANCE_SOL = 0.01;

/**
 * Oracle Publisher class
 *
 * Manages publisher keypair and handles price submissions to the oracle program.
 */
export class OraclePublisher {
  private connection: Connection;
  private keypair: Keypair;
  private programId: PublicKey;
  private publisherPda: PublicKey | null = null;
  private escrowPda: PublicKey | null = null;

  /**
   * Create a new OraclePublisher instance
   *
   * @param rpcUrl - Solana RPC URL
   * @param programId - Oracle program ID
   * @param keypairData - Publisher keypair as Uint8Array
   */
  constructor(rpcUrl: string, programId: string, keypairData: Uint8Array) {
    this.connection = new Connection(rpcUrl, CONFIRMATION_COMMITMENT);
    this.keypair = Keypair.fromSecretKey(keypairData);
    this.programId = new PublicKey(programId);

    logger.info(`Publisher initialized: ${this.keypair.publicKey.toBase58()}`);
  }

  /**
   * Get publisher public key
   */
  getPublicKey(): PublicKey {
    return this.keypair.publicKey;
  }

  /**
   * Get publisher public key as string
   */
  getPublicKeyString(): string {
    return this.keypair.publicKey.toBase58();
  }

  /**
   * Derive publisher PDA
   */
  async derivePublisherPDA(): Promise<PublicKey> {
    if (this.publisherPda) {
      return this.publisherPda;
    }

    const [pda] = PublicKey.findProgramAddressSync(
      [Buffer.from(PUBLISHER_SEED), this.keypair.publicKey.toBuffer()],
      this.programId
    );

    this.publisherPda = pda;
    logger.debug(`Publisher PDA: ${pda.toBase58()}`);
    return pda;
  }

  /**
   * Derive escrow PDA for publisher
   */
  async deriveEscrowPDA(): Promise<PublicKey> {
    if (this.escrowPda) {
      return this.escrowPda;
    }

    const publisherPda = await this.derivePublisherPDA();
    const [pda] = PublicKey.findProgramAddressSync(
      [Buffer.from(ESCROW_SEED), publisherPda.toBuffer()],
      this.programId
    );

    this.escrowPda = pda;
    logger.debug(`Escrow PDA: ${pda.toBase58()}`);
    return pda;
  }

  /**
   * Check SOL balance
   */
  async checkBalance(): Promise<number> {
    const balance = await this.connection.getBalance(this.keypair.publicKey);
    const solBalance = balance / LAMPORTS_PER_SOL;
    logger.debug(`Publisher balance: ${solBalance.toFixed(4)} SOL`);
    return solBalance;
  }

  /**
   * Validate publisher has sufficient balance for transactions
   */
  async validateBalance(): Promise<boolean> {
    const balance = await this.checkBalance();
    if (balance < MIN_BALANCE_SOL) {
      logger.error(
        `Insufficient balance: ${balance.toFixed(4)} SOL (need ${MIN_BALANCE_SOL} SOL)`
      );
      return false;
    }
    return true;
  }

  /**
   * Check if publisher is registered on-chain
   */
  async checkRegistration(): Promise<boolean> {
    try {
      const publisherPda = await this.derivePublisherPDA();
      const accountInfo = await this.connection.getAccountInfo(publisherPda);

      if (!accountInfo) {
        logger.warn("Publisher not registered on-chain");
        return false;
      }

      logger.info("Publisher is registered on-chain");
      return true;
    } catch (error) {
      logger.error(`Failed to check registration: ${error}`);
      return false;
    }
  }

  /**
   * Submit price to the oracle program
   *
   * @param feedPda - Price feed PDA address
   * @param productPda - Product PDA address
   * @param submissionsPda - Submissions PDA address
   * @param price - Price to submit (as float)
   * @param decimals - Price decimals for conversion
   * @param symbol - Symbol for logging
   * @returns Submission result
   */
  async submitPrice(
    feedPda: string,
    productPda: string,
    submissionsPda: string,
    price: number,
    decimals: number,
    symbol: string
  ): Promise<SubmissionResult> {
    const startTime = Date.now();

    try {
      // Convert price to fixed-point integer
      const scaleFactor = Math.pow(10, decimals);
      const priceScaled = new BN(Math.round(price * scaleFactor));

      logger.debug(`Submitting price: ${symbol} = ${price} (scaled: ${priceScaled.toString()})`);

      // Derive PDAs
      const publisherPda = await this.derivePublisherPDA();

      // Convert string addresses to PublicKeys
      const feedPubkey = new PublicKey(feedPda);
      const productPubkey = new PublicKey(productPda);
      const submissionsPubkey = new PublicKey(submissionsPda);

      // Derive global config PDA
      const [configPda] = PublicKey.findProgramAddressSync(
        [Buffer.from("global_config")],
        this.programId
      );

      // Build instruction data
      // Instruction discriminator for "update_price" from IDL
      const discriminator = Buffer.from([
        61, 34, 117, 155, 75, 34, 123, 208
      ]);

      // Encode price as u64 (little-endian)
      const priceBuffer = Buffer.alloc(8);
      priceScaled.toArrayLike(Buffer, "le", 8).copy(priceBuffer);

      const instructionData = Buffer.concat([discriminator, priceBuffer]);

      // Build instruction
      // Account order must match IDL: authority, config, publisher, product, price_feed, submissions
      const instruction = new TransactionInstruction({
        programId: this.programId,
        keys: [
          { pubkey: this.keypair.publicKey, isSigner: true, isWritable: true },
          { pubkey: configPda, isSigner: false, isWritable: false },
          { pubkey: publisherPda, isSigner: false, isWritable: true },
          { pubkey: productPubkey, isSigner: false, isWritable: false },
          { pubkey: feedPubkey, isSigner: false, isWritable: true },
          { pubkey: submissionsPubkey, isSigner: false, isWritable: true },
        ],
        data: instructionData,
      });

      // Create and send transaction with retry
      const result = await this.sendTransactionWithRetry(instruction, symbol);

      if (result.success && result.signature) {
        const duration = Date.now() - startTime;
        logSubmission(symbol, price, result.signature, result.slot || 0);
        logger.debug(`Submission completed in ${duration}ms`);
      }

      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      logSubmissionError(symbol, errorMessage);
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Send transaction with retry logic
   */
  private async sendTransactionWithRetry(
    instruction: TransactionInstruction,
    symbol: string
  ): Promise<SubmissionResult> {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        // Create transaction
        const transaction = new Transaction().add(instruction);

        // Get recent blockhash
        const { blockhash, lastValidBlockHeight } =
          await this.connection.getLatestBlockhash(CONFIRMATION_COMMITMENT);
        transaction.recentBlockhash = blockhash;
        transaction.feePayer = this.keypair.publicKey;

        // Send and confirm transaction
        const signature = await sendAndConfirmTransaction(
          this.connection,
          transaction,
          [this.keypair],
          {
            commitment: CONFIRMATION_COMMITMENT,
            maxRetries: 0, // We handle retries ourselves
          }
        );

        // Get transaction details for slot
        const txDetails = await this.connection.getTransaction(signature, {
          commitment: CONFIRMATION_COMMITMENT,
          maxSupportedTransactionVersion: 0,
        });

        return {
          success: true,
          signature,
          slot: txDetails?.slot,
        };
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        if (attempt < MAX_RETRIES) {
          logger.warn(
            `Submission attempt ${attempt}/${MAX_RETRIES} failed for ${symbol}: ${lastError.message}`
          );
          // Exponential backoff
          await this.sleep(RETRY_DELAY_MS * Math.pow(2, attempt - 1));
        }
      }
    }

    return {
      success: false,
      error: lastError?.message || "Max retries exceeded",
    };
  }

  /**
   * Sleep utility
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Get current RPC latency
   */
  async getRpcLatency(): Promise<number> {
    const start = Date.now();
    await this.connection.getSlot();
    return Date.now() - start;
  }

  /**
   * Close connection
   */
  async close(): Promise<void> {
    // Connection doesn't need explicit closing in web3.js
    logger.debug("Publisher connection closed");
  }
}

export default OraclePublisher;