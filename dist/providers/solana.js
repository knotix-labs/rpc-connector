import { KnotixNodeDownError, KnotixRateLimitError, KnotixInvalidResponseError, } from '../errors.js';
// ─── Solana Provider ───────────────────────────────────────────────────────────
// Uses raw JSON-RPC fetch — no @solana/web3.js dependency.
export class SolanaProvider {
    url;
    timeoutMs;
    idCounter = 0;
    constructor(url, timeoutMs = 10_000) {
        this.url = url;
        this.timeoutMs = timeoutMs;
    }
    async rpc(method, params = []) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), this.timeoutMs);
        let res;
        try {
            res = await fetch(this.url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ jsonrpc: '2.0', id: ++this.idCounter, method, params }),
                signal: controller.signal,
            });
        }
        catch (err) {
            throw new KnotixNodeDownError(this.url, err);
        }
        finally {
            clearTimeout(timer);
        }
        if (res.status === 429)
            throw new KnotixRateLimitError(this.url);
        if (!res.ok)
            throw new KnotixNodeDownError(this.url, new Error(`HTTP ${res.status}`));
        const json = await res.json();
        if (json.error !== undefined) {
            const { code, message } = json.error;
            if (code === 429 || /rate.?limit/i.test(message))
                throw new KnotixRateLimitError(this.url);
            throw new KnotixInvalidResponseError(`${message} (code ${code})`, json.error);
        }
        return json.result;
    }
    // ─── IKnotixProvider ────────────────────────────────────────────────────────
    async getBalance(address) {
        const result = await this.rpc('getBalance', [
            address,
            { commitment: 'confirmed' },
        ]);
        // Returns lamports (1 SOL = 10^9 lamports)
        return result.value.toString();
    }
    async getTransactionStatus(txHash) {
        const result = await this.rpc('getSignatureStatuses', [[txHash], { searchTransactionHistory: true }]);
        const status = result.value[0];
        if (status === null || status === undefined)
            return 'not_found';
        if (status.err !== null && status.err !== undefined)
            return 'failed';
        if (status.confirmationStatus === 'confirmed' ||
            status.confirmationStatus === 'finalized')
            return 'confirmed';
        return 'pending';
    }
    async getLatestBlock() {
        return this.rpc('getSlot', [{ commitment: 'confirmed' }]);
    }
    async estimateFees(_tx) {
        // Solana charges a flat 5000 lamports per signature plus optional priority fees.
        // A full estimate requires a serialized message; return the baseline here.
        try {
            const result = await this.rpc('getFeeForMessage', [
                '',
                { commitment: 'confirmed' },
            ]);
            return BigInt(result.value ?? 5_000);
        }
        catch {
            return 5000n;
        }
    }
    async broadcastTransaction(rawTx) {
        return this.rpc('sendTransaction', [
            rawTx,
            { encoding: 'base64', preflightCommitment: 'confirmed' },
        ]);
    }
}
//# sourceMappingURL=solana.js.map