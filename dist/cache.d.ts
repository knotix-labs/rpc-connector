/**
 * Minimal in-memory TTL cache. Thread-safe for single-threaded JS runtimes.
 * Stale entries are evicted lazily on read and eagerly via `prune()`.
 */
export declare class TTLCache {
    private readonly ttlMs;
    private readonly store;
    constructor(ttlMs: number);
    get<T>(key: string): T | undefined;
    set<T>(key: string, value: T, ttlOverrideMs?: number): void;
    delete(key: string): void;
    has(key: string): boolean;
    clear(): void;
    /** Evict all expired entries. Call periodically to reclaim memory. */
    prune(): void;
    get size(): number;
}
//# sourceMappingURL=cache.d.ts.map