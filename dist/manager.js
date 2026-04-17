import { ProviderFactory } from './factory.js';
import { TTLCache } from './cache.js';
import { KnotixAllNodesFailedError, KnotixNodeDownError, KnotixRateLimitError, } from './errors.js';
import { EvmWebSocket } from './providers/evm.js';
// ─── Knotix Manager ────────────────────────────────────────────────────────────
//
// Wraps one or more provider instances for a single chain and adds:
//   • Automatic node rotation with exponential back-off on failures
//   • Rate-limit detection with a 30-second cool-down per node
//   • Short-lived TTL cache for balance and block-height responses
//   • Batch balance requests (EVM only) to reduce HTTP round-trips
//   • WebSocket lifecycle management (EVM only)
export class KnotixManager {
    config;
    nodes;
    currentIndex = 0;
    cache;
    ws = undefined;
    maxRetries;
    constructor(config) {
        this.config = config;
        if (config.rpcUrls.length === 0) {
            throw new Error('NetworkConfig must contain at least one rpcUrl');
        }
        this.nodes = config.rpcUrls.map(url => ({
            url,
            provider: ProviderFactory.create(url, config),
            failures: 0,
            backoffUntil: 0,
        }));
        this.cache = new TTLCache(config.cacheTime ?? 7_000);
        this.maxRetries = config.maxRetries ?? 3;
    }
    // ─── Node Selection ─────────────────────────────────────────────────────────
    pickNode() {
        const now = Date.now();
        // Walk the ring starting from the current index, prefer healthy nodes
        for (let i = 0; i < this.nodes.length; i++) {
            const candidate = this.nodes[(this.currentIndex + i) % this.nodes.length];
            if (candidate.backoffUntil <= now) {
                this.currentIndex = (this.currentIndex + i) % this.nodes.length;
                return candidate;
            }
        }
        // All nodes are in back-off — return the one with the shortest remaining wait
        return this.nodes.reduce((best, node) => node.backoffUntil < best.backoffUntil ? node : best);
    }
    penalise(node, isRateLimit) {
        node.failures++;
        // Rate-limited nodes cool down for 30s; unreachable nodes use exponential back-off
        const backoffMs = isRateLimit
            ? 30_000
            : Math.min(500 * 2 ** node.failures, 60_000);
        node.backoffUntil = Date.now() + backoffMs;
        // Pre-advance the ring so the next call immediately tries a different node
        this.currentIndex = (this.currentIndex + 1) % this.nodes.length;
    }
    recover(node) {
        node.failures = 0;
        node.backoffUntil = 0;
    }
    // ─── Failover Executor ──────────────────────────────────────────────────────
    async withFailover(op) {
        let lastErr;
        for (let attempt = 0; attempt < this.maxRetries; attempt++) {
            const node = this.pickNode();
            try {
                const result = await op(node.provider);
                this.recover(node);
                return result;
            }
            catch (err) {
                lastErr = err;
                if (err instanceof KnotixRateLimitError) {
                    this.penalise(node, true);
                }
                else if (err instanceof KnotixNodeDownError) {
                    this.penalise(node, false);
                }
                else {
                    // Non-transient errors (bad response, unsupported operation, etc.) bubble up
                    throw err;
                }
            }
        }
        throw new KnotixAllNodesFailedError(this.maxRetries, lastErr);
    }
    // ─── IKnotixProvider ────────────────────────────────────────────────────────
    async getBalance(address) {
        const key = `bal:${address}`;
        const hit = this.cache.get(key);
        if (hit !== undefined)
            return hit;
        const balance = await this.withFailover(p => p.getBalance(address));
        this.cache.set(key, balance);
        return balance;
    }
    /**
     * Fetch balances for multiple addresses. On EVM chains, groups uncached
     * addresses into a single JSON-RPC batch call; on other chains falls back
     * to concurrent individual requests.
     */
    async getBalances(addresses) {
        const result = new Map();
        const uncached = [];
        for (const addr of addresses) {
            const hit = this.cache.get(`bal:${addr}`);
            if (hit !== undefined) {
                result.set(addr, hit);
            }
            else {
                uncached.push(addr);
            }
        }
        if (uncached.length === 0)
            return result;
        if (this.config.chainFamily === 'evm') {
            await this.withFailover(async (provider) => {
                const evmProvider = provider;
                const hexBalances = await evmProvider.batch(uncached.map(addr => ({ method: 'eth_getBalance', params: [addr, 'latest'] })));
                hexBalances.forEach((hex, i) => {
                    const addr = uncached[i];
                    const balance = BigInt(hex).toString();
                    result.set(addr, balance);
                    this.cache.set(`bal:${addr}`, balance);
                });
            });
        }
        else {
            // Non-EVM: fire concurrently, each call going through its own failover
            await Promise.all(uncached.map(async (addr) => {
                const bal = await this.getBalance(addr);
                result.set(addr, bal);
            }));
        }
        return result;
    }
    async getTransactionStatus(txHash) {
        const key = `tx:${txHash}`;
        // Cache confirmed/failed terminal states indefinitely within the TTL window;
        // never cache 'pending' so callers get live updates.
        const hit = this.cache.get(key);
        if (hit !== undefined && hit !== 'pending')
            return hit;
        const status = await this.withFailover(p => p.getTransactionStatus(txHash));
        if (status !== 'pending')
            this.cache.set(key, status);
        return status;
    }
    async getLatestBlock() {
        const key = 'blk:latest';
        const hit = this.cache.get(key);
        if (hit !== undefined)
            return hit;
        const block = await this.withFailover(p => p.getLatestBlock());
        this.cache.set(key, block);
        return block;
    }
    async estimateFees(tx) {
        // Fee estimates depend on current mempool state; never cache
        return this.withFailover(p => p.estimateFees(tx));
    }
    async broadcastTransaction(rawTx) {
        // Broadcasts are not idempotent — do not cache or retry on failure
        const node = this.pickNode();
        try {
            const txHash = await node.provider.broadcastTransaction(rawTx);
            this.recover(node);
            return txHash;
        }
        catch (err) {
            if (err instanceof KnotixNodeDownError)
                this.penalise(node, false);
            throw err;
        }
    }
    // ─── WebSocket Support (EVM only) ───────────────────────────────────────────
    connectWebSocket() {
        if (this.config.chainFamily !== 'evm') {
            throw new Error(`WebSocket subscriptions are only available for EVM chains (got '${this.config.chainFamily}')`);
        }
        const wsUrls = this.config.wsUrls;
        if (wsUrls === undefined || wsUrls.length === 0) {
            throw new Error('Provide at least one WSS URL via NetworkConfig.wsUrls');
        }
        if (this.ws === undefined) {
            this.ws = new EvmWebSocket(wsUrls[0]);
        }
        return this.ws;
    }
    disconnectWebSocket() {
        this.ws?.disconnect();
        this.ws = undefined;
    }
    // ─── Diagnostics ────────────────────────────────────────────────────────────
    getNodeHealth() {
        const now = Date.now();
        return this.nodes.map(n => ({
            url: n.url,
            failures: n.failures,
            healthy: n.backoffUntil <= now,
            backoffRemainingMs: Math.max(0, n.backoffUntil - now),
        }));
    }
    /** Manually force the manager onto the next node in the rotation. */
    rotateNode() {
        this.currentIndex = (this.currentIndex + 1) % this.nodes.length;
    }
    clearCache() {
        this.cache.clear();
    }
    pruneCache() {
        this.cache.prune();
    }
}
//# sourceMappingURL=manager.js.map