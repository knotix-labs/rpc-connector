import type { IKnotixProvider, IKnotixWebSocket, Transaction, TransactionStatus, BlockInfo, SubscriptionCallback } from '../types.js';
export declare class EvmProvider implements IKnotixProvider {
    readonly url: string;
    private readonly timeoutMs;
    private idCounter;
    constructor(url: string, timeoutMs?: number);
    private nextId;
    private post;
    private rpc;
    /** Send multiple calls in a single HTTP round-trip (JSON-RPC batch). */
    batch<T>(calls: ReadonlyArray<{
        method: string;
        params: unknown[];
    }>): Promise<T[]>;
    getBalance(address: string): Promise<string>;
    getTransactionStatus(txHash: string): Promise<TransactionStatus>;
    getLatestBlock(): Promise<number>;
    estimateFees(tx: Transaction): Promise<bigint>;
    broadcastTransaction(rawTx: string): Promise<string>;
}
export declare class EvmWebSocket implements IKnotixWebSocket {
    private readonly wsUrl;
    private ws;
    private idCounter;
    private reconnectTimer?;
    private readonly callbacks;
    private readonly pending;
    constructor(wsUrl: string);
    private connect;
    private sendWs;
    subscribeToNewBlocks(cb: SubscriptionCallback<BlockInfo>): Promise<string>;
    subscribeToAddress(address: string, cb: SubscriptionCallback<unknown>): Promise<string>;
    unsubscribe(subscriptionId: string): Promise<void>;
    disconnect(): void;
}
//# sourceMappingURL=evm.d.ts.map