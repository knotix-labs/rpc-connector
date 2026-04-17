// ─── Base Error ────────────────────────────────────────────────────────────────

export class KnotixError extends Error {
  constructor(message: string, public override readonly cause?: unknown) {
    super(message);
    this.name = 'KnotixError';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

// ─── Node Unreachable ──────────────────────────────────────────────────────────

export class KnotixNodeDownError extends KnotixError {
  constructor(
    public readonly url: string,
    cause?: unknown,
  ) {
    super(`RPC node unreachable: ${url}`, cause);
    this.name = 'KnotixNodeDownError';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

// ─── Rate Limit ────────────────────────────────────────────────────────────────

export class KnotixRateLimitError extends KnotixError {
  constructor(
    public readonly url: string,
    /** Milliseconds to wait before retrying, if the server provided a hint. */
    public readonly retryAfterMs?: number,
  ) {
    super(
      `Rate limit exceeded on ${url}` +
        (retryAfterMs !== undefined ? ` — retry after ${retryAfterMs}ms` : ''),
    );
    this.name = 'KnotixRateLimitError';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

// ─── Malformed / Unexpected Response ──────────────────────────────────────────

export class KnotixInvalidResponseError extends KnotixError {
  constructor(
    detail: string,
    public readonly raw?: unknown,
  ) {
    super(`Invalid RPC response: ${detail}`);
    this.name = 'KnotixInvalidResponseError';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

// ─── Unsupported Operation ─────────────────────────────────────────────────────

export class KnotixUnsupportedOperationError extends KnotixError {
  constructor(operation: string, chainFamily: string) {
    super(`'${operation}' is not supported for chain family '${chainFamily}'`);
    this.name = 'KnotixUnsupportedOperationError';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

// ─── All Nodes Exhausted ───────────────────────────────────────────────────────

export class KnotixAllNodesFailedError extends KnotixError {
  constructor(
    public readonly attempts: number,
    cause?: unknown,
  ) {
    super(`All ${attempts} RPC node attempt(s) failed`, cause);
    this.name = 'KnotixAllNodesFailedError';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
