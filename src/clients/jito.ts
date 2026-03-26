import { Connection, Transaction, VersionedTransaction, PublicKey, SystemProgram } from '@solana/web3.js';
import axios from 'axios';
import { Logger } from '../utils/logger';

export class JitoClient {
  private connection: Connection;
  private logger: Logger;
  private rpcUrl: string;
  private tipAccount: PublicKey;

  constructor(rpcUrl: string, tipAccount: string, logger?: Logger) {
    this.rpcUrl = rpcUrl;
    this.connection = new Connection(rpcUrl, 'confirmed');
    this.tipAccount = new PublicKey(tipAccount);
    this.logger = logger || new Logger();
  }

  async sendTransactionWithJito(
    transaction: Transaction | VersionedTransaction,
    tipAmountLamports: number = 10000,
    maxRetries: number = 3
  ): Promise<string> {
    try {
      // Add tip transfer instruction to transaction
      if (transaction instanceof Transaction) {
        const tipIx = SystemProgram.transfer({
          fromPubkey: transaction.feePayer!,
          toPubkey: this.tipAccount,
          lamports: tipAmountLamports,
        });
        transaction.add(tipIx);
      }

      // Send via Jito block engine
      const serialized = transaction.serialize({
        requireAllSignatures: false,
        verifySignatures: false,
      });

      let lastError: any;
      for (let i = 0; i < maxRetries; i++) {
        try {
          const response = await axios.post(
            `${this.rpcUrl}/api/v1/bundles`,
            {
              jsonrpc: '2.0',
              id: 1,
              method: 'sendBundle',
              params: [
                [Buffer.from(serialized).toString('base64')],
              ],
            },
            {
              headers: {
                'Content-Type': 'application/json',
              },
              timeout: 30000,
            }
          );

          if (response.data.result) {
            this.logger.info('Transaction sent via Jito', {
              signature: response.data.result,
              attempt: i + 1,
            });
            return response.data.result;
          }
        } catch (error: any) {
          lastError = error;
          this.logger.warn(`Jito send attempt ${i + 1} failed`, error.message);
          if (i < maxRetries - 1) {
            await new Promise((resolve) => setTimeout(resolve, 1000 * (i + 1)));
          }
        }
      }

      throw lastError || new Error('Failed to send transaction via Jito');
    } catch (error) {
      this.logger.error('Failed to send transaction with Jito', error);
      throw error;
    }
  }

  async confirmTransaction(
    signature: string,
    timeoutMs: number = 30000
  ): Promise<boolean> {
    try {
      const startTime = Date.now();
      
      while (Date.now() - startTime < timeoutMs) {
        const status = await this.connection.getSignatureStatus(signature);
        
        if (status.value?.confirmationStatus === 'confirmed' || 
            status.value?.confirmationStatus === 'finalized') {
          this.logger.info('Transaction confirmed', { signature });
          return true;
        }
        
        if (status.value?.err) {
          this.logger.error('Transaction failed', { signature, error: status.value.err });
          return false;
        }
        
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }

      this.logger.warn('Transaction confirmation timeout', { signature });
      return false;
    } catch (error) {
      this.logger.error('Failed to confirm transaction', error);
      return false;
    }
  }

  getConnection(): Connection {
    return this.connection;
  }
}
