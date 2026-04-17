import type { IKnotixProvider, Transaction, TransactionStatus } from '../types.js';
export declare class UtxoProvider implements IKnotixProvider {
    readonly url: string;
    private readonly timeoutMs;
    constructor(url: string, timeoutMs?: number);
    private get;
    private getText;
    getBalance(address: string): Promise<string>;
    getTransactionStatus(txHash: string): Promise<TransactionStatus>;
    getLatestBlock(): Promise<number>;
    estimateFees(tx: Transaction): Promise<bigint>;
    broadcastTransaction(rawTx: string): Promise<string>;
}
//# sourceMappingURL=utxo.d.ts.map