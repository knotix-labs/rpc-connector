import { KnotixNodeDownError, KnotixRateLimitError, KnotixInvalidResponseError, } from '../errors.js';
// ─── UTXO Provider (Esplora API) ───────────────────────────────────────────────
// Targets Bitcoin and Litecoin via a self-hosted or public Esplora instance.
export class UtxoProvider {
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
            res = await fetch(`${this.url}${path}`, { signal: controller.signal });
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
    async getText(path) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), this.timeoutMs);
        let res;
        try {
            res = await fetch(`${this.url}${path}`, { signal: controller.signal });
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
        return res.text();
    }
    // ─── IKnotixProvider ────────────────────────────────────────────────────────
    async getBalance(address) {
        const data = await this.get(`/address/${address}`);
        // Confirmed balance in satoshis, excluding unconfirmed mempool outputs
        const balance = data.chain_stats.funded_txo_sum - data.chain_stats.spent_txo_sum;
        return balance.toString();
    }
    async getTransactionStatus(txHash) {
        const tx = await this.get(`/tx/${txHash}`);
        if (tx === null || !('txid' in tx))
            return 'not_found';
        return tx.status.confirmed ? 'confirmed' : 'pending';
    }
    async getLatestBlock() {
        const raw = await this.getText('/blocks/tip/height');
        const height = parseInt(raw.trim(), 10);
        if (isNaN(height))
            throw new KnotixInvalidResponseError('Invalid block height', raw);
        return height;
    }
    async estimateFees(tx) {
        // Esplora returns fee rates (sat/vByte) keyed by confirmation target (blocks)
        const feeRates = await this.get('/fee-estimates');
        // Target 3 blocks; fall back to 6-block or a hard-coded floor
        const feeRate = feeRates['3'] ?? feeRates['6'] ?? 10;
        // P2WPKH virtual-byte estimation
        const inputCount = tx.inputs?.length ?? 1;
        const outputCount = tx.outputs?.length ?? 2;
        const vsize = 10 + inputCount * 68 + outputCount * 31;
        return BigInt(Math.ceil(feeRate * vsize));
    }
    async broadcastTransaction(rawTx) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), this.timeoutMs);
        let res;
        try {
            res = await fetch(`${this.url}/tx`, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain' },
                body: rawTx,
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
        if (!res.ok) {
            const detail = await res.text();
            throw new KnotixInvalidResponseError(`Broadcast rejected: ${detail}`);
        }
        // Esplora responds with the txid as plain text on success
        return res.text();
    }
}
//# sourceMappingURL=utxo.js.map