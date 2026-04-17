import type { IKnotixProvider, Transaction, TransactionStatus } from '../types.js';
export declare class SolanaProvider implements IKnotixProvider {
    readonly url: string;
    private readonly timeoutMs;
    private idCounter;
    constructor(url: string, timeoutMs?: number);
    private rpc;
    getBalance(address: string): Promise<string>;
    getTransactionStatus(txHash: string): Promise<TransactionStatus>;
    getLatestBlock(): Promise<number>;
    estimateFees(_tx: Transaction): Promise<bigint>;
    broadcastTransaction(rawTx: string): Promise<string>;
}
//# sourceMappingURL=solana.d.ts.map