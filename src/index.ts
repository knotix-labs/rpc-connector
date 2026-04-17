// Public API surface — import from '@knotix-labs/rpc-connector'

export type {
  ChainFamily,
  EvmChain,
  UtxoChain,
  TransactionStatus,
  Transaction,
  TokenInfo,
  BlockInfo,
  IKnotixProvider,
  IKnotixWebSocket,
  SubscriptionCallback,
  NetworkConfig,
  NodeHealth,
} from './types.js';

export {
  KnotixError,
  KnotixNodeDownError,
  KnotixRateLimitError,
  KnotixInvalidResponseError,
  KnotixUnsupportedOperationError,
  KnotixAllNodesFailedError,
} from './errors.js';

export { TTLCache } from './cache.js';
export { ProviderFactory } from './factory.js';
export { KnotixManager } from './manager.js';

// ─── Providers ─────────────────────────────────────────────────────────────────
export { EvmProvider, EvmWebSocket } from './providers/evm.js';
export { SolanaProvider } from './providers/solana.js';
export { UtxoProvider } from './providers/utxo.js';
export { StellarProvider } from './providers/stellar.js';
export { TronProvider } from './providers/tron.js';
export { XrpProvider } from './providers/xrp.js';
export { DogeProvider } from './providers/doge.js';
export { CardanoProvider } from './providers/cardano.js';
export { CosmosProvider } from './providers/cosmos.js';
export { AlgorandProvider } from './providers/algorand.js';
export { NearProvider } from './providers/near.js';
export { SuiProvider } from './providers/sui.js';
export { AptosProvider } from './providers/aptos.js';
export { PolkadotProvider } from './providers/polkadot.js';
export { TezosProvider } from './providers/tezos.js';
export { HederaProvider } from './providers/hedera.js';
export { MultiversXProvider } from './providers/multiversx.js';
