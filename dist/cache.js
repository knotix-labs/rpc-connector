/**
 * Minimal in-memory TTL cache. Thread-safe for single-threaded JS runtimes.
 * Stale entries are evicted lazily on read and eagerly via `prune()`.
 */
export class TTLCache {
    ttlMs;
    store = new Map();
    constructor(ttlMs) {
        this.ttlMs = ttlMs;
    }
    get(key) {
        const entry = this.store.get(key);
        if (entry === undefined)
            return undefined;
        if (Date.now() > entry.expiresAt) {
            this.store.delete(key);
            return undefined;
        }
        return entry.value;
    }
    set(key, value, ttlOverrideMs) {
        this.store.set(key, {
            value,
            expiresAt: Date.now() + (ttlOverrideMs ?? this.ttlMs),
        });
    }
    delete(key) {
        this.store.delete(key);
    }
    has(key) {
        return this.get(key) !== undefined;
    }
    clear() {
        this.store.clear();
    }
    /** Evict all expired entries. Call periodically to reclaim memory. */
    prune() {
        const now = Date.now();
        for (const [key, entry] of this.store) {
            if (now > entry.expiresAt)
                this.store.delete(key);
        }
    }
    get size() {
        return this.store.size;
    }
}
//# sourceMappingURL=cache.js.map