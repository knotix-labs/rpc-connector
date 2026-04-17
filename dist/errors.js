// ─── Base Error ────────────────────────────────────────────────────────────────
export class KnotixError extends Error {
    cause;
    constructor(message, cause) {
        super(message);
        this.cause = cause;
        this.name = 'KnotixError';
        Object.setPrototypeOf(this, new.target.prototype);
    }
}
// ─── Node Unreachable ──────────────────────────────────────────────────────────
export class KnotixNodeDownError extends KnotixError {
    url;
    constructor(url, cause) {
        super(`RPC node unreachable: ${url}`, cause);
        this.url = url;
        this.name = 'KnotixNodeDownError';
        Object.setPrototypeOf(this, new.target.prototype);
    }
}
// ─── Rate Limit ────────────────────────────────────────────────────────────────
export class KnotixRateLimitError extends KnotixError {
    url;
    retryAfterMs;
    constructor(url, 
    /** Milliseconds to wait before retrying, if the server provided a hint. */
    retryAfterMs) {
        super(`Rate limit exceeded on ${url}` +
            (retryAfterMs !== undefined ? ` — retry after ${retryAfterMs}ms` : ''));
        this.url = url;
        this.retryAfterMs = retryAfterMs;
        this.name = 'KnotixRateLimitError';
        Object.setPrototypeOf(this, new.target.prototype);
    }
}
// ─── Malformed / Unexpected Response ──────────────────────────────────────────
export class KnotixInvalidResponseError extends KnotixError {
    raw;
    constructor(detail, raw) {
        super(`Invalid RPC response: ${detail}`);
        this.raw = raw;
        this.name = 'KnotixInvalidResponseError';
        Object.setPrototypeOf(this, new.target.prototype);
    }
}
// ─── Unsupported Operation ─────────────────────────────────────────────────────
export class KnotixUnsupportedOperationError extends KnotixError {
    constructor(operation, chainFamily) {
        super(`'${operation}' is not supported for chain family '${chainFamily}'`);
        this.name = 'KnotixUnsupportedOperationError';
        Object.setPrototypeOf(this, new.target.prototype);
    }
}
// ─── All Nodes Exhausted ───────────────────────────────────────────────────────
export class KnotixAllNodesFailedError extends KnotixError {
    attempts;
    constructor(attempts, cause) {
        super(`All ${attempts} RPC node attempt(s) failed`, cause);
        this.attempts = attempts;
        this.name = 'KnotixAllNodesFailedError';
        Object.setPrototypeOf(this, new.target.prototype);
    }
}
//# sourceMappingURL=errors.js.map