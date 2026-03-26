import * as dotenv from 'dotenv';

dotenv.config();

export interface Config {
  // Solana Network
  solanaRpcUrl: string;
  solanaNetwork: 'mainnet-beta' | 'devnet' | 'testnet';
  
  // Wallet
  privateKey: string;
  targetWalletAddress: string;
  
  // Yellowstone gRPC
  yellowstoneGrpcUrl: string;
  yellowstoneApiKey?: string;
  
  // Helius RPC
  heliusRpcUrl: string;
  
  // Jito
  jitoRpcUrl: string;
  jitoTipAccount: string;
  
  // Meteora Program IDs
  meteoraDbcProgramId: string;
  meteoraDammV1ProgramId: string;
  meteoraDammV2ProgramId: string;
  meteoraDlmmProgramId: string;
  
  // Trading Configuration
  ownSellLogicEnabled: boolean;
  stopLossPercentage: number;
  takeProfitPercentage: number;
  slippageTolerance: number;
  maxPositionSizeSol: number;
  minPositionSizeSol: number;
  
  // Transaction Configuration
  priorityFeeLamports: number;
  maxRetries: number;
  confirmationTimeoutMs: number;
  
  // Logging
  logLevel: string;
  logFile?: string;
}

export function loadConfig(): Config {
  return {
    solanaRpcUrl: process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com',
    solanaNetwork: (process.env.SOLANA_NETWORK || 'mainnet-beta') as 'mainnet-beta' | 'devnet' | 'testnet',
    privateKey: process.env.PRIVATE_KEY || '',
    targetWalletAddress: process.env.TARGET_WALLET_ADDRESS || '',
    yellowstoneGrpcUrl: process.env.YELLOWSTONE_GRPC_URL || '',
    yellowstoneApiKey: process.env.YELLOWSTONE_API_KEY,
    heliusRpcUrl: process.env.HELIUS_RPC_URL || '',
    jitoRpcUrl: process.env.JITO_RPC_URL || 'https://mainnet.block-engine.jito.wtf',
    jitoTipAccount: process.env.JITO_TIP_ACCOUNT || '96gYZGLnJYVFmbjzopPSU6QiEV5fGqZNyN9nmxvrDXLF',
    meteoraDbcProgramId: process.env.METEORA_DBC_PROGRAM_ID || 'DBCOoS4dThzJhi3UcBrqQbBvDcWDVxzpwdnJ9gxn24gw',
    meteoraDammV1ProgramId: process.env.METEORA_DAMM_V1_PROGRAM_ID || '6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P',
    meteoraDammV2ProgramId: process.env.METEORA_DAMM_V2_PROGRAM_ID || '6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P',
    meteoraDlmmProgramId: process.env.METEORA_DLMM_PROGRAM_ID || 'LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo',
    ownSellLogicEnabled: process.env.OWN_SELL_LOGIC_ENABLED === 'true',
    stopLossPercentage: parseFloat(process.env.STOP_LOSS_PERCENTAGE || '5.0'),
    takeProfitPercentage: parseFloat(process.env.TAKE_PROFIT_PERCENTAGE || '10.0'),
    slippageTolerance: parseFloat(process.env.SLIPPAGE_TOLERANCE || '1.0'),
    maxPositionSizeSol: parseFloat(process.env.MAX_POSITION_SIZE_SOL || '1.0'),
    minPositionSizeSol: parseFloat(process.env.MIN_POSITION_SIZE_SOL || '0.01'),
    priorityFeeLamports: parseInt(process.env.PRIORITY_FEE_LAMPORTS || '10000', 10),
    maxRetries: parseInt(process.env.MAX_RETRIES || '3', 10),
    confirmationTimeoutMs: parseInt(process.env.CONFIRMATION_TIMEOUT_MS || '30000', 10),
    logLevel: process.env.LOG_LEVEL || 'info',
    logFile: process.env.LOG_FILE,
  };
}
