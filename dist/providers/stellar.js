import { KnotixNodeDownError, KnotixRateLimitError, KnotixInvalidResponseError, } from '../errors.js';
// ─── Stellar Provider (Horizon REST API) ──────────────────────────────────────
export class StellarProvider {
    url;
    timeoutMs;
    constructor(url, timeoutMs = 10_000) {
        this.url = url;
        this.timeoutMs = timeoutMs;
    }
    async get(path) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), this.timeoutMs);
        let res;
        try {
            res = await fetch(`${this.url}${path}`, {
                headers: { Accept: 'application/json' },
                signal: controller.signal,
            });
        }
        catch (err) {
            throw new KnotixNodeDownError(this.url, err);
        }
        finally {
            clearTimeout(timer);
        }
        if (res.status === 404)
            return null;
        if (res.status === 429)
            throw new KnotixRateLimitError(this.url);
        if (!res.ok)
            throw new KnotixNodeDownError(this.url, new Error(`HTTP ${res.status}`));
        return res.json();
    }
    // ─── IKnotixProvider ────────────────────────────────────────────────────────
    async getBalance(address) {
        const account = await this.get(`/accounts/${address}`);
        const native = account.balances.find(b => b.asset_type === 'native');
        if (native === undefined)
            throw new KnotixInvalidResponseError('No native XLM balance', account);
        // Horizon returns XLM as a decimal string; convert to stroops (1 XLM = 10^7)
        return Math.round(parseFloat(native.balance) * 1e7).toString();
    }
    async getTransactionStatus(txHash) {
        const tx = await this.get(`/transactions/${txHash}`);
        if (tx === null)
            return 'not_found';
        return tx.successful ? 'confirmed' : 'failed';
    }
    async getLatestBlock() {
        const page = await this.get('/ledgers?order=desc&limit=1');
        const seq = page._embedded.records[0]?.sequence;
        if (seq === undefined)
            throw new KnotixInvalidResponseError('Cannot parse ledger sequence', page);
        return seq;
    }
    async estimateFees(_tx) {
        const stats = await this.get('/fee_stats');
        // last_ledger_base_fee is in stroops
        return BigInt(stats.last_ledger_base_fee ?? '100');
    }
    async broadcastTransaction(rawTx) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), this.timeoutMs);
        let res;
        try {
            res = await fetch(`${this.url}/transactions`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({ tx: rawTx }).toString(),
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
        const body = await res.json();
        if (!res.ok) {
            throw new KnotixInvalidResponseError(`Broadcast failed: ${body.detail ?? 'unknown error'}`, body.extras?.result_codes);
        }
        if (body.hash === undefined)
            throw new KnotixInvalidResponseError('No hash in response', body);
        return body.hash;
    }
}
//# sourceMappingURL=stellar.js.map