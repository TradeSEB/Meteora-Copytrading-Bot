import { Connection, Keypair, PublicKey } from '@solana/web3.js';
import { TransactionData, TradeSignal, Position } from '../types';
import { Config } from '../config';
import { Logger } from '../utils/logger';
import { MeteoraDEX } from '../dex/meteora';
import { PositionManager } from './positionManager';
import { HeliusClient } from '../clients/helius';
import { JitoClient } from '../clients/jito';

export class CopyTrader {
  private wallet: Keypair;
  private targetWallet: PublicKey;
  private meteoraDEX: MeteoraDEX;
  private positionManager: PositionManager;
  private heliusClient: HeliusClient;
  private jitoClient: JitoClient;
  private logger: Logger;
  private config: Config;
  private isRunning: boolean = false;

  constructor(
    wallet: Keypair,
    targetWallet: PublicKey,
    connection: Connection,
    config: Config,
    logger?: Logger
  ) {
    this.wallet = wallet;
    this.targetWallet = targetWallet;
    this.config = config;
    this.logger = logger || new Logger();
    
    this.meteoraDEX = new MeteoraDEX(connection, config, this.heliusClient, this.logger);
    this.positionManager = new PositionManager(config, this.logger);
    this.heliusClient = new HeliusClient(config.heliusRpcUrl, this.logger);
    this.jitoClient = new JitoClient(
      config.jitoRpcUrl,
      config.jitoTipAccount,
      this.logger
    );
  }

  async handleTransaction(transactionData: TransactionData): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    try {
      this.logger.debug('Processing transaction', {
        signature: transactionData.signature,
        slot: transactionData.slot,
      });

      // Parse transaction to extract trade signal
      const tradeSignal = this.meteoraDEX.parseTransactionForTrade(
        transactionData,
        this.targetWallet
      );

      if (!tradeSignal) {
        this.logger.debug('Transaction does not contain Meteora trade');
        return;
      }

      this.logger.info('Trade signal detected', {
        type: tradeSignal.type,
        mint: tradeSignal.mint.toBase58(),
        amount: tradeSignal.amount,
        poolType: tradeSignal.poolType,
      });

      // Execute copy trade
      await this.executeCopyTrade(tradeSignal);
    } catch (error) {
      this.logger.error('Error handling transaction', error);
    }
  }

  private async executeCopyTrade(signal: TradeSignal): Promise<void> {
    try {
      if (signal.type === 'buy') {
        await this.executeBuy(signal);
      } else if (signal.type === 'sell') {
        await this.executeSell(signal);
      }
    } catch (error) {
      this.logger.error('Failed to execute copy trade', error);
      throw error;
    }
  }

  private async executeBuy(signal: TradeSignal): Promise<void> {
    try {
      // Calculate buy amount (can be scaled or use same amount)
      const buyAmountSol = Math.min(
        signal.amount,
        this.config.maxPositionSizeSol
      );

      if (buyAmountSol < this.config.minPositionSizeSol) {
        this.logger.warn('Buy amount below minimum', { buyAmountSol });
        return;
      }

      // Get current price for position tracking
      const currentPrice = await this.meteoraDEX.getTokenPrice(
        signal.mint,
        signal.poolAddress,
        signal.poolType
      );

      // Execute buy
      const signature = await this.meteoraDEX.executeBuy(
        signal,
        this.wallet,
        buyAmountSol
      );

      // Confirm transaction via Jito
      const confirmed = await this.jitoClient.confirmTransaction(
        signature,
        this.config.confirmationTimeoutMs
      );

      if (confirmed) {
        // Add position to manager
        const position: Position = {
          mint: signal.mint,
          amount: buyAmountSol,
          entryPrice: currentPrice || 0,
          entryTime: new Date(),
          poolType: signal.poolType,
          poolAddress: signal.poolAddress,
        };

        this.positionManager.addPosition(position);
        this.logger.info('Buy order executed successfully', {
          signature,
          mint: signal.mint.toBase58(),
          amount: buyAmountSol,
        });
      } else {
        this.logger.error('Buy order confirmation failed', { signature });
      }
    } catch (error) {
      this.logger.error('Failed to execute buy', error);
      throw error;
    }
  }

  private async executeSell(signal: TradeSignal): Promise<void> {
    try {
      // Check if we have a position for this token
      const position = this.positionManager.getPosition(
        signal.mint,
        signal.poolAddress
      );

      if (!position) {
        this.logger.warn('No position found for sell signal', {
          mint: signal.mint.toBase58(),
        });
        return;
      }

      // Execute sell
      const signature = await this.meteoraDEX.executeSell(
        signal,
        this.wallet,
        position.amount
      );

      // Confirm transaction via Jito
      const confirmed = await this.jitoClient.confirmTransaction(
        signature,
        this.config.confirmationTimeoutMs
      );

      if (confirmed) {
        // Remove position
        this.positionManager.removePosition(signal.mint, signal.poolAddress);
        this.logger.info('Sell order executed successfully', {
          signature,
          mint: signal.mint.toBase58(),
          amount: position.amount,
        });
      } else {
        this.logger.error('Sell order confirmation failed', { signature });
      }
    } catch (error) {
      this.logger.error('Failed to execute sell', error);
      throw error;
    }
  }

  async checkPositionsForStopLossTakeProfit(): Promise<void> {
    if (!this.config.ownSellLogicEnabled) {
      return;
    }

    const positions = this.positionManager.getAllPositions();

    for (const position of positions) {
      try {
        const currentPrice = await this.meteoraDEX.getTokenPrice(
          position.mint,
          position.poolAddress,
          position.poolType
        );

        if (currentPrice <= 0) {
          continue;
        }

        if (this.positionManager.shouldSell(currentPrice, position)) {
          // Create sell signal
          const sellSignal: TradeSignal = {
            type: 'sell',
            mint: position.mint,
            amount: position.amount,
            poolType: position.poolType,
            poolAddress: position.poolAddress,
            timestamp: new Date(),
          };

          await this.executeSell(sellSignal);
        }
      } catch (error) {
        this.logger.error('Error checking position', {
          mint: position.mint.toBase58(),
          error,
        });
      }
    }
  }

  start(): void {
    this.isRunning = true;
    this.logger.info('Copy trader started');

    // Start periodic position checks for stop loss/take profit
    if (this.config.ownSellLogicEnabled) {
      setInterval(() => {
        this.checkPositionsForStopLossTakeProfit().catch((error) => {
          this.logger.error('Error in position check interval', error);
        });
      }, 5000); // Check every 5 seconds
    }
  }

  stop(): void {
    this.isRunning = false;
    this.logger.info('Copy trader stopped');
  }

  getIsRunning(): boolean {
    return this.isRunning;
  }
}
