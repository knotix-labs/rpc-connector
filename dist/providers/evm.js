import { KnotixNodeDownError, KnotixRateLimitError, KnotixInvalidResponseError, } from '../errors.js';
// ─── EVM Provider ─────────────────────────────────────────────────────────────
export class EvmProvider {
    url;
    timeoutMs;
    idCounter = 0;
    constructor(url, timeoutMs = 10_000) {
        this.url = url;
        this.timeoutMs = timeoutMs;
    }
    nextId() {
        return ++this.idCounter;
    }
    async post(payload) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), this.timeoutMs);
        let res;
        try {
            res = await fetch(this.url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
                signal: controller.signal,
            });
        }
        catch (err) {
            throw new KnotixNodeDownError(this.url, err);
        }
        finally {
            clearTimeout(timer);
        }
        if (res.status === 429) {
            const raw = res.headers.get('Retry-After');
            const retryMs = raw !== null ? parseInt(raw, 10) * 1_000 : undefined;
            throw new KnotixRateLimitError(this.url, retryMs);
        }
        if (!res.ok) {
            throw new KnotixNodeDownError(this.url, new Error(`HTTP ${res.status} ${res.statusText}`));
        }
        return res.json();
    }
    async rpc(method, params = []) {
        const body = { jsonrpc: '2.0', id: this.nextId(), method, params };
        const json = await this.post(body);
        if (json.error !== undefined) {
            const { code, message } = json.error;
            if (code === -32005 || /rate.?limit/i.test(message)) {
                throw new KnotixRateLimitError(this.url);
            }
            throw new KnotixInvalidResponseError(`${message} (code ${code})`, json.error);
        }
        if (json.result === undefined) {
            throw new KnotixInvalidResponseError('Missing result field', json);
        }
        return json.result;
    }
    /** Send multiple calls in a single HTTP round-trip (JSON-RPC batch). */
    async batch(calls) {
        const bodies = calls.map(c => ({
            jsonrpc: '2.0',
            id: this.nextId(),
            method: c.method,
            params: c.params,
        }));
        const responses = await this.post(bodies);
        // Sort by id to match request order (spec allows any order in batch responses)
        const indexed = new Map(responses.map(r => [r.id, r]));
        return bodies.map(req => {
            const r = indexed.get(req.id);
            if (r === undefined)
                throw new KnotixInvalidResponseError(`Missing batch response for id ${req.id}`);
            if (r.error !== undefined)
                throw new KnotixInvalidResponseError(r.error.message, r.error);
            return r.result;
        });
    }
    // ─── IKnotixProvider ────────────────────────────────────────────────────────
    async getBalance(address) {
        const hex = await this.rpc('eth_getBalance', [address, 'latest']);
        return BigInt(hex).toString();
    }
    async getTransactionStatus(txHash) {
        const receipt = await this.rpc('eth_getTransactionReceipt', [txHash]);
        if (receipt === null) {
            const tx = await this.rpc('eth_getTransactionByHash', [txHash]);
            return tx !== null ? 'pending' : 'not_found';
        }
        return receipt.status === '0x1' ? 'confirmed' : 'failed';
    }
    async getLatestBlock() {
        const hex = await this.rpc('eth_blockNumber');
        return parseInt(hex, 16);
    }
    async estimateFees(tx) {
        const evmTx = {};
        if (tx.from !== undefined)
            evmTx['from'] = tx.from;
        if (tx.to !== undefined)
            evmTx['to'] = tx.to;
        if (tx.value !== undefined)
            evmTx['value'] = `0x${tx.value.toString(16)}`;
        if (tx.data !== undefined)
            evmTx['data'] = tx.data;
        if (tx.gasLimit !== undefined)
            evmTx['gas'] = `0x${tx.gasLimit.toString(16)}`;
        const gasHex = await this.rpc('eth_estimateGas', [evmTx, 'latest']);
        const gas = BigInt(gasHex);
        // Prefer EIP-1559 fee model; fall back to legacy gasPrice
        try {
            const block = await this.rpc('eth_getBlockByNumber', [
                'latest',
                false,
            ]);
            if (block.baseFeePerGas !== undefined) {
                const baseFee = BigInt(block.baseFeePerGas);
                const priorityFee = 1500000000n; // 1.5 Gwei default tip
                return gas * (baseFee + priorityFee);
            }
        }
        catch {
            // Chain does not support EIP-1559 — continue to legacy path
        }
        const gasPriceHex = await this.rpc('eth_gasPrice');
        return gas * BigInt(gasPriceHex);
    }
    async broadcastTransaction(rawTx) {
        return this.rpc('eth_sendRawTransaction', [rawTx]);
    }
}
export class EvmWebSocket {
    wsUrl;
    ws;
    idCounter = 0;
    reconnectTimer;
    callbacks = new Map();
    pending = new Map();
    constructor(wsUrl) {
        this.wsUrl = wsUrl;
        this.connect();
    }
    connect() {
        this.ws = new WebSocket(this.wsUrl);
        this.ws.addEventListener('message', (event) => {
            const msg = JSON.parse(event.data);
            if ('id' in msg && msg.id !== undefined) {
                const deferred = this.pending.get(msg.id);
                if (deferred === undefined)
                    return;
                this.pending.delete(msg.id);
                if (msg.error !== undefined) {
                    deferred.reject(new KnotixInvalidResponseError(msg.error.message));
                }
                else {
                    deferred.resolve(msg.result);
                }
                return;
            }
            if (msg.method === 'eth_subscription' && msg.params !== undefined) {
                const cb = this.callbacks.get(msg.params.subscription);
                cb?.(msg.params.result);
            }
        });
        this.ws.addEventListener('close', () => {
            this.reconnectTimer = setTimeout(() => this.connect(), 2_000);
        });
        this.ws.addEventListener('error', () => {
            this.ws.close();
        });
    }
    sendWs(method, params) {
        return new Promise((resolve, reject) => {
            const id = ++this.idCounter;
            this.pending.set(id, {
                resolve: v => resolve(v),
                reject,
            });
            this.ws.send(JSON.stringify({ jsonrpc: '2.0', id, method, params }));
        });
    }
    async subscribeToNewBlocks(cb) {
        const subId = await this.sendWs('eth_subscribe', ['newHeads']);
        this.callbacks.set(subId, cb);
        return subId;
    }
    async subscribeToAddress(address, cb) {
        const subId = await this.sendWs('eth_subscribe', ['logs', { address }]);
        this.callbacks.set(subId, cb);
        return subId;
    }
    async unsubscribe(subscriptionId) {
        await this.sendWs('eth_unsubscribe', [subscriptionId]);
        this.callbacks.delete(subscriptionId);
    }
    disconnect() {
        clearTimeout(this.reconnectTimer);
        // Prevent the close handler from scheduling a reconnect
        this.ws.removeEventListener('close', this.connect);
        this.ws.close();
    }
}
//# sourceMappingURL=evm.js.map