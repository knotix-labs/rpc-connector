export declare class KnotixError extends Error {
    readonly cause?: unknown | undefined;
    constructor(message: string, cause?: unknown | undefined);
}
export declare class KnotixNodeDownError extends KnotixError {
    readonly url: string;
    constructor(url: string, cause?: unknown);
}
export declare class KnotixRateLimitError extends KnotixError {
    readonly url: string;
    /** Milliseconds to wait before retrying, if the server provided a hint. */
    readonly retryAfterMs?: number | undefined;
    constructor(url: string, 
    /** Milliseconds to wait before retrying, if the server provided a hint. */
    retryAfterMs?: number | undefined);
}
export declare class KnotixInvalidResponseError extends KnotixError {
    readonly raw?: unknown | undefined;
    constructor(detail: string, raw?: unknown | undefined);
}
export declare class KnotixUnsupportedOperationError extends KnotixError {
    constructor(operation: string, chainFamily: string);
}
export declare class KnotixAllNodesFailedError extends KnotixError {
    readonly attempts: number;
    constructor(attempts: number, cause?: unknown);
}
//# sourceMappingURL=errors.d.ts.map