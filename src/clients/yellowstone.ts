import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import { PublicKey } from '@solana/web3.js';
import { Logger } from '../utils/logger';
import { TransactionData } from '../types';

const PROTO_PATH = __dirname + '/../../proto/yellowstone.proto';

export class YellowstoneClient {
  private client: any;
  private logger: Logger;
  private stream: any;
  private isConnected: boolean = false;

  constructor(
    private grpcUrl: string,
    private apiKey?: string,
    logger?: Logger
  ) {
    this.logger = logger || new Logger();
    this.initializeClient();
  }

  private initializeClient(): void {
    try {
      const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
        keepCase: true,
        longs: String,
        enums: String,
        defaults: true,
        oneof: true,
      });

      const protoDescriptor = grpc.loadPackageDefinition(packageDefinition) as any;
      const yellowstoneProto = protoDescriptor.yellowstone;

      // Parse gRPC URL
      const url = new URL(this.grpcUrl.replace('grpc://', 'http://'));
      const address = `${url.hostname}:${url.port || 10000}`;

      this.client = new yellowstoneProto.YellowstoneGrpc(
        address,
        grpc.credentials.createInsecure()
      );

      this.logger.info('Yellowstone gRPC client initialized', { address });
    } catch (error) {
      this.logger.error('Failed to initialize Yellowstone client', error);
      throw error;
    }
  }

  async subscribeToAccount(targetWallet: PublicKey): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        const request = {
          accounts: {
            solana: {
              account: [targetWallet.toBase58()],
            },
          },
        };

        const metadata = new grpc.Metadata();
        if (this.apiKey) {
          metadata.add('authorization', `Bearer ${this.apiKey}`);
        }

        this.stream = this.client.subscribe(request, metadata);

        this.stream.on('data', (data: any) => {
          this.logger.debug('Received transaction data from Yellowstone', data);
          this.handleTransaction(data);
        });

        this.stream.on('error', (error: any) => {
          this.logger.error('Yellowstone stream error', error);
          this.isConnected = false;
          reject(error);
        });

        this.stream.on('end', () => {
          this.logger.warn('Yellowstone stream ended');
          this.isConnected = false;
        });

        this.isConnected = true;
        this.logger.info('Subscribed to Yellowstone gRPC stream', {
          targetWallet: targetWallet.toBase58(),
        });
        resolve();
      } catch (error) {
        this.logger.error('Failed to subscribe to Yellowstone', error);
        reject(error);
      }
    });
  }

  private handleTransaction(data: any): void {
    // Parse Yellowstone transaction data
    // This is a simplified parser - actual implementation depends on Yellowstone proto structure
    try {
      const transactionData: TransactionData = {
        signature: data.signature || '',
        slot: data.slot || 0,
        accountKeys: data.accountKeys || [],
        programIds: data.programIds || [],
        timestamp: new Date(),
      };

      // Emit event for transaction handler
      if (this.onTransaction) {
        this.onTransaction(transactionData);
      }
    } catch (error) {
      this.logger.error('Error parsing transaction data', error);
    }
  }

  onTransaction?: (data: TransactionData) => void;

  disconnect(): void {
    if (this.stream) {
      this.stream.cancel();
      this.stream = null;
    }
    this.isConnected = false;
    this.logger.info('Disconnected from Yellowstone gRPC');
  }

  getIsConnected(): boolean {
    return this.isConnected;
  }
}
