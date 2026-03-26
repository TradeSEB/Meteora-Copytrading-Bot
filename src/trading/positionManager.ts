import { PublicKey } from '@solana/web3.js';
import { Position } from '../types';
import { Logger } from '../utils/logger';
import { Config } from '../config';

export class PositionManager {
  private positions: Map<string, Position> = new Map();
  private logger: Logger;
  private config: Config;

  constructor(config: Config, logger?: Logger) {
    this.config = config;
    this.logger = logger || new Logger();
  }

  addPosition(position: Position): void {
    const key = this.getPositionKey(position.mint, position.poolAddress);
    this.positions.set(key, position);
    this.logger.info('Position added', {
      mint: position.mint.toBase58(),
      amount: position.amount,
      entryPrice: position.entryPrice,
    });
  }

  removePosition(mint: PublicKey, poolAddress: PublicKey): void {
    const key = this.getPositionKey(mint, poolAddress);
    const position = this.positions.get(key);
    if (position) {
      this.positions.delete(key);
      this.logger.info('Position removed', {
        mint: mint.toBase58(),
        amount: position.amount,
      });
    }
  }

  getPosition(mint: PublicKey, poolAddress: PublicKey): Position | undefined {
    const key = this.getPositionKey(mint, poolAddress);
    return this.positions.get(key);
  }

  getAllPositions(): Position[] {
    return Array.from(this.positions.values());
  }

  checkStopLoss(currentPrice: number, position: Position): boolean {
    if (!this.config.ownSellLogicEnabled) {
      return false;
    }

    const priceChange = ((currentPrice - position.entryPrice) / position.entryPrice) * 100;
    const stopLossThreshold = -this.config.stopLossPercentage;

    if (priceChange <= stopLossThreshold) {
      this.logger.warn('Stop loss triggered', {
        mint: position.mint.toBase58(),
        entryPrice: position.entryPrice,
        currentPrice,
        priceChange: priceChange.toFixed(2) + '%',
      });
      return true;
    }

    return false;
  }

  checkTakeProfit(currentPrice: number, position: Position): boolean {
    if (!this.config.ownSellLogicEnabled) {
      return false;
    }

    const priceChange = ((currentPrice - position.entryPrice) / position.entryPrice) * 100;
    const takeProfitThreshold = this.config.takeProfitPercentage;

    if (priceChange >= takeProfitThreshold) {
      this.logger.info('Take profit triggered', {
        mint: position.mint.toBase58(),
        entryPrice: position.entryPrice,
        currentPrice,
        priceChange: priceChange.toFixed(2) + '%',
      });
      return true;
    }

    return false;
  }

  shouldSell(currentPrice: number, position: Position): boolean {
    return (
      this.checkStopLoss(currentPrice, position) ||
      this.checkTakeProfit(currentPrice, position)
    );
  }

  private getPositionKey(mint: PublicKey, poolAddress: PublicKey): string {
    return `${mint.toBase58()}-${poolAddress.toBase58()}`;
  }
}
