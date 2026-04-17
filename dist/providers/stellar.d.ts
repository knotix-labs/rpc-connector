import type { IKnotixProvider, Transaction, TransactionStatus } from '../types.js';
export declare class StellarProvider implements IKnotixProvider {
    readonly url: string;
    private readonly timeoutMs;
    constructor(url: string, timeoutMs?: number);
    private get;
    getBalance(address: string): Promise<string>;
    getTransactionStatus(txHash: string): Promise<TransactionStatus>;
    getLatestBlock(): Promise<number>;
    estimateFees(_tx: Transaction): Promise<bigint>;
    broadcastTransaction(rawTx: string): Promise<string>;
}
//# sourceMappingURL=stellar.d.ts.map