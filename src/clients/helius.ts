import { Connection, PublicKey, Blockhash } from '@solana/web3.js';
import axios from 'axios';
import { Logger } from '../utils/logger';

export class HeliusClient {
  private connection: Connection;
  private logger: Logger;
  private rpcUrl: string;

  constructor(rpcUrl: string, logger?: Logger) {
    this.rpcUrl = rpcUrl;
    this.connection = new Connection(rpcUrl, 'confirmed');
    this.logger = logger || new Logger();
  }

  async getLatestBlockhash(): Promise<Blockhash> {
    try {
      const blockhash = await this.connection.getLatestBlockhash('confirmed');
      this.logger.debug('Retrieved latest blockhash from Helius', {
        blockhash: blockhash.blockhash,
      });
      return blockhash.blockhash;
    } catch (error) {
      this.logger.error('Failed to get latest blockhash from Helius', error);
      throw error;
    }
  }

  async getBlockhashWithCommitment(commitment: 'processed' | 'confirmed' | 'finalized' = 'confirmed'): Promise<{ blockhash: Blockhash; lastValidBlockHeight: number }> {
    try {
      const result = await this.connection.getLatestBlockhash(commitment);
      this.logger.debug('Retrieved blockhash with commitment', {
        blockhash: result.blockhash,
        lastValidBlockHeight: result.lastValidBlockHeight,
        commitment,
      });
      return result;
    } catch (error) {
      this.logger.error('Failed to get blockhash with commitment', error);
      throw error;
    }
  }

  getConnection(): Connection {
    return this.connection;
  }
}
