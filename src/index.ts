import { Connection, Keypair, PublicKey } from '@solana/web3.js';
import * as bs58 from 'bs58';
import { loadConfig, Config } from './config';
import { Logger } from './utils/logger';
import { YellowstoneClient } from './clients/yellowstone';
import { CopyTrader } from './trading/copyTrader';

async function main() {
  const config = loadConfig();
  const logger = new Logger(config.logLevel, config.logFile);

  logger.info('Starting Meteora Copy Trading Bot');

  // Validate configuration
  if (!config.privateKey) {
    logger.error('PRIVATE_KEY is required in .env file');
    process.exit(1);
  }

  if (!config.targetWalletAddress) {
    logger.error('TARGET_WALLET_ADDRESS is required in .env file');
    process.exit(1);
  }

  if (!config.yellowstoneGrpcUrl) {
    logger.error('YELLOWSTONE_GRPC_URL is required in .env file');
    process.exit(1);
  }

  if (!config.heliusRpcUrl) {
    logger.error('HELIUS_RPC_URL is required in .env file');
    process.exit(1);
  }

  try {
    // Initialize wallet
    const walletKeypair = Keypair.fromSecretKey(bs58.decode(config.privateKey));
    logger.info('Wallet initialized', {
      publicKey: walletKeypair.publicKey.toBase58(),
    });

    // Initialize target wallet
    const targetWallet = new PublicKey(config.targetWalletAddress);
    logger.info('Target wallet set', {
      targetWallet: targetWallet.toBase58(),
    });

    // Initialize Solana connection
    const connection = new Connection(config.solanaRpcUrl, 'confirmed');
    logger.info('Solana connection established', {
      rpcUrl: config.solanaRpcUrl,
    });

    // Initialize Yellowstone gRPC client
    const yellowstoneClient = new YellowstoneClient(
      config.yellowstoneGrpcUrl,
      config.yellowstoneApiKey,
      logger
    );

    // Initialize copy trader
    const copyTrader = new CopyTrader(
      walletKeypair,
      targetWallet,
      connection,
      config,
      logger
    );

    // Set up transaction handler
    yellowstoneClient.onTransaction = async (transactionData) => {
      await copyTrader.handleTransaction(transactionData);
    };

    // Start copy trader
    copyTrader.start();

    // Subscribe to target wallet transactions
    logger.info('Subscribing to target wallet transactions...');
    await yellowstoneClient.subscribeToAccount(targetWallet);

    logger.info('Bot is running. Press Ctrl+C to stop.');

    // Handle graceful shutdown
    process.on('SIGINT', async () => {
      logger.info('Shutting down...');
      copyTrader.stop();
      yellowstoneClient.disconnect();
      process.exit(0);
    });

    process.on('SIGTERM', async () => {
      logger.info('Shutting down...');
      copyTrader.stop();
      yellowstoneClient.disconnect();
      process.exit(0);
    });
  } catch (error) {
    logger.error('Fatal error', error);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error('Unhandled error:', error);
  process.exit(1);
});
