// ─── Chain Taxonomy ───────────────────────────────────────────────────────────

export type ChainFamily =
  | 'evm' | 'solana' | 'utxo' | 'stellar' | 'tron'
  | 'xrp' | 'doge' | 'cardano' | 'cosmos' | 'algorand'
  | 'near' | 'sui' | 'aptos' | 'polkadot' | 'tezos'
  | 'hedera' | 'multiversx';

export type EvmChain = 'ethereum' | 'bsc' | 'polygon' | 'avalanche' | (string & {});
export type UtxoChain = 'bitcoin' | 'litecoin' | (string & {});

// ─── Transaction Status ────────────────────────────────────────────────────────

export type TransactionStatus = 'pending' | 'confirmed' | 'failed' | 'not_found';

// ─── Generic Transaction ───────────────────────────────────────────────────────
// Fields are optional so callers only populate what their chain needs.

export interface Transaction {
  from?: string;
  to?: string;
  value?: bigint;
  data?: string;

  // EVM-specific
  gasLimit?: bigint;
  gasPrice?: bigint;
  maxFeePerGas?: bigint;
  maxPriorityFeePerGas?: bigint;
  nonce?: number;
  chainId?: number;

  // UTXO-specific
  inputs?: ReadonlyArray<{ txid: string; vout: number }>;
  outputs?: ReadonlyArray<{ address: string; value: bigint }>;
  feeRate?: number;
}

// ─── Block Info ────────────────────────────────────────────────────────────────

export interface BlockInfo {
  number: number;
  hash: string;
  timestamp: number;
  parentHash?: string;
}

// ─── Token Support ─────────────────────────────────────────────────────────────

export interface TokenInfo {
  /**
   * Token identifier, chain-specific:
   * - EVM   → contract address  (0x…)
   * - Solana → mint address
   * - Tron  → TRC-20 contract   (T…)
   * - Stellar → asset code      (e.g. "USDC")
   */
  address: string;

  /** Asset issuer address — required for Stellar assets, ignored elsewhere. */
  issuer?: string;

  /** Informational: ticker symbol, e.g. "USDT". Not used for lookups. */
  symbol?: string;

  /** Informational: decimal places of the token. Not used for lookups. */
  decimals?: number;
}

// ─── Core Provider Interface ───────────────────────────────────────────────────

export interface IKnotixProvider {
  getBalance(address: string): Promise<string>;
  getTransactionStatus(txHash: string): Promise<TransactionStatus>;
  getLatestBlock(): Promise<number>;
  estimateFees(tx: Transaction): Promise<bigint>;
  broadcastTransaction(rawTx: string): Promise<string>;

  /**
   * Return the token balance as a raw integer string (smallest unit, no decimals).
   * Throws KnotixUnsupportedOperationError for chain families without token support
   * (e.g. UTXO).
   */
  getTokenBalance(walletAddress: string, token: TokenInfo): Promise<string>;
}

// ─── WebSocket Subscription Interface ─────────────────────────────────────────

export type SubscriptionCallback<T = unknown> = (data: T) => void;

export interface IKnotixWebSocket {
  subscribeToNewBlocks(cb: SubscriptionCallback<BlockInfo>): Promise<string>;
  subscribeToAddress(address: string, cb: SubscriptionCallback<unknown>): Promise<string>;
  unsubscribe(subscriptionId: string): Promise<void>;
  disconnect(): void;
}

// ─── Network Configuration ─────────────────────────────────────────────────────

export interface NetworkConfig {
  /** Human-readable name, e.g. "Ethereum Mainnet" */
  name: string;
  chainFamily: ChainFamily;

  /** Ordered list of RPC endpoints. Manager cycles through on failure. */
  rpcUrls: ReadonlyArray<string>;

  /** Optional WSS endpoints for real-time subscriptions (EVM only). */
  wsUrls?: ReadonlyArray<string>;

  /** EVM chain ID (used for gas estimation / tx signing context). */
  chainId?: number;

  /** Ticker symbol of the native currency, e.g. "ETH", "SOL", "BTC". */
  nativeCurrency?: string;

  /** Esplora or Blockbook (UTXO only). Defaults to 'esplora'. */
  utxoApi?: 'esplora' | 'blockbook';

  /** Per-request HTTP timeout in milliseconds. Default: 10_000. */
  requestTimeout?: number;

  /** Maximum failover attempts across all nodes. Default: 3. */
  maxRetries?: number;

  /** Balance cache TTL in milliseconds. Default: 7_000. */
  cacheTime?: number;
}

// ─── Node Health Snapshot ──────────────────────────────────────────────────────

export interface NodeHealth {
  url: string;
  failures: number;
  healthy: boolean;
  backoffRemainingMs: number;
}
