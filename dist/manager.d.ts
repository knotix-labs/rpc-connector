import type { IKnotixProvider, IKnotixWebSocket, NetworkConfig, NodeHealth, Transaction, TransactionStatus } from './types.js';
export declare class KnotixManager implements IKnotixProvider {
    private readonly config;
    private readonly nodes;
    private currentIndex;
    private readonly cache;
    private ws;
    private readonly maxRetries;
    constructor(config: NetworkConfig);
    private pickNode;
    private penalise;
    private recover;
    private withFailover;
    getBalance(address: string): Promise<string>;
    /**
     * Fetch balances for multiple addresses. On EVM chains, groups uncached
     * addresses into a single JSON-RPC batch call; on other chains falls back
     * to concurrent individual requests.
     */
    getBalances(addresses: ReadonlyArray<string>): Promise<Map<string, string>>;
    getTransactionStatus(txHash: string): Promise<TransactionStatus>;
    getLatestBlock(): Promise<number>;
    estimateFees(tx: Transaction): Promise<bigint>;
    broadcastTransaction(rawTx: string): Promise<string>;
    connectWebSocket(): IKnotixWebSocket;
    disconnectWebSocket(): void;
    getNodeHealth(): NodeHealth[];
    /** Manually force the manager onto the next node in the rotation. */
    rotateNode(): void;
    clearCache(): void;
    pruneCache(): void;
}
//# sourceMappingURL=manager.d.ts.map