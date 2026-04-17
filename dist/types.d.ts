export type ChainFamily = 'evm' | 'solana' | 'utxo' | 'stellar';
export type EvmChain = 'ethereum' | 'bsc' | 'polygon' | 'avalanche' | (string & {});
export type UtxoChain = 'bitcoin' | 'litecoin' | (string & {});
export type TransactionStatus = 'pending' | 'confirmed' | 'failed' | 'not_found';
export interface Transaction {
    from?: string;
    to?: string;
    value?: bigint;
    data?: string;
    gasLimit?: bigint;
    gasPrice?: bigint;
    maxFeePerGas?: bigint;
    maxPriorityFeePerGas?: bigint;
    nonce?: number;
    chainId?: number;
    inputs?: ReadonlyArray<{
        txid: string;
        vout: number;
    }>;
    outputs?: ReadonlyArray<{
        address: string;
        value: bigint;
    }>;
    feeRate?: number;
}
export interface BlockInfo {
    number: number;
    hash: string;
    timestamp: number;
    parentHash?: string;
}
export interface IKnotixProvider {
    getBalance(address: string): Promise<string>;
    getTransactionStatus(txHash: string): Promise<TransactionStatus>;
    getLatestBlock(): Promise<number>;
    estimateFees(tx: Transaction): Promise<bigint>;
    broadcastTransaction(rawTx: string): Promise<string>;
}
export type SubscriptionCallback<T = unknown> = (data: T) => void;
export interface IKnotixWebSocket {
    subscribeToNewBlocks(cb: SubscriptionCallback<BlockInfo>): Promise<string>;
    subscribeToAddress(address: string, cb: SubscriptionCallback<unknown>): Promise<string>;
    unsubscribe(subscriptionId: string): Promise<void>;
    disconnect(): void;
}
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
export interface NodeHealth {
    url: string;
    failures: number;
    healthy: boolean;
    backoffRemainingMs: number;
}
//# sourceMappingURL=types.d.ts.map