import { PublicKey } from '@solana/web3.js';

export interface Position {
  mint: PublicKey;
  amount: number;
  entryPrice: number;
  entryTime: Date;
  poolType: 'DBC' | 'DAMM_V1' | 'DAMM_V2' | 'DLMM';
  poolAddress: PublicKey;
}

export interface TradeSignal {
  type: 'buy' | 'sell';
  mint: PublicKey;
  amount: number;
  poolType: 'DBC' | 'DAMM_V1' | 'DAMM_V2' | 'DLMM';
  poolAddress: PublicKey;
  timestamp: Date;
}

export interface TransactionData {
  signature: string;
  slot: number;
  accountKeys: string[];
  programIds: string[];
  timestamp: Date;
}

export enum MeteoraPoolType {
  DBC = 'DBC',
  DAMM_V1 = 'DAMM_V1',
  DAMM_V2 = 'DAMM_V2',
  DLMM = 'DLMM',
}
