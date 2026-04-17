import type {
  IKnotixProvider,
  IKnotixWebSocket,
  NetworkConfig,
  NodeHealth,
  Transaction,
  TransactionStatus,
  TokenInfo,
} from './types.js';
import { ProviderFactory } from './factory.js';
import { TTLCache } from './cache.js';
import {
  KnotixAllNodesFailedError,
  KnotixNodeDownError,
  KnotixRateLimitError,
} from './errors.js';
import { EvmProvider, EvmWebSocket } from './providers/evm.js';

// ─── Internal Node State ───────────────────────────────────────────────────────

interface NodeState {
  readonly url: string;
  readonly provider: IKnotixProvider;
  failures: number;
  backoffUntil: number; // epoch ms
}

// ─── Knotix Manager ────────────────────────────────────────────────────────────
//
// Wraps one or more provider instances for a single chain and adds:
//   • Automatic node rotation with exponential back-off on failures
//   • Rate-limit detection with a 30-second cool-down per node
//   • Short-lived TTL cache for balance and block-height responses
//   • Batch balance requests (EVM only) to reduce HTTP round-trips
//   • WebSocket lifecycle management (EVM only)

export class KnotixManager implements IKnotixProvider {
  private readonly nodes: NodeState[];
  private currentIndex = 0;
  private readonly cache: TTLCache;
  private ws: IKnotixWebSocket | undefined = undefined;
  private readonly maxRetries: number;

  constructor(private readonly config: NetworkConfig) {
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

  private pickNode(): NodeState {
    const now = Date.now();

    // Walk the ring starting from the current index, prefer healthy nodes
    for (let i = 0; i < this.nodes.length; i++) {
      const candidate = this.nodes[(this.currentIndex + i) % this.nodes.length]!;
      if (candidate.backoffUntil <= now) {
        this.currentIndex = (this.currentIndex + i) % this.nodes.length;
        return candidate;
      }
    }

    // All nodes are in back-off — return the one with the shortest remaining wait
    return this.nodes.reduce((best, node) =>
      node.backoffUntil < best.backoffUntil ? node : best,
    );
  }

  private penalise(node: NodeState, isRateLimit: boolean): void {
    node.failures++;

    // Rate-limited nodes cool down for 30s; unreachable nodes use exponential back-off
    const backoffMs = isRateLimit
      ? 30_000
      : Math.min(500 * 2 ** node.failures, 60_000);

    node.backoffUntil = Date.now() + backoffMs;

    // Pre-advance the ring so the next call immediately tries a different node
    this.currentIndex = (this.currentIndex + 1) % this.nodes.length;
  }

  private recover(node: NodeState): void {
    node.failures = 0;
    node.backoffUntil = 0;
  }

  // ─── Failover Executor ──────────────────────────────────────────────────────

  private async withFailover<T>(
    op: (provider: IKnotixProvider) => Promise<T>,
  ): Promise<T> {
    let lastErr: unknown;

    for (let attempt = 0; attempt < this.maxRetries; attempt++) {
      const node = this.pickNode();
      try {
        const result = await op(node.provider);
        this.recover(node);
        return result;
      } catch (err) {
        lastErr = err;
        if (err instanceof KnotixRateLimitError) {
          this.penalise(node, true);
        } else if (err instanceof KnotixNodeDownError) {
          this.penalise(node, false);
        } else {
          // Non-transient errors (bad response, unsupported operation, etc.) bubble up
          throw err;
        }
      }
    }

    throw new KnotixAllNodesFailedError(this.maxRetries, lastErr);
  }

  // ─── IKnotixProvider ────────────────────────────────────────────────────────

  async getBalance(address: string): Promise<string> {
    const key = `bal:${address}`;
    const hit = this.cache.get<string>(key);
    if (hit !== undefined) return hit;

    const balance = await this.withFailover(p => p.getBalance(address));
    this.cache.set(key, balance);
    return balance;
  }

  /**
   * Fetch balances for multiple addresses. On EVM chains, groups uncached
   * addresses into a single JSON-RPC batch call; on other chains falls back
   * to concurrent individual requests.
   */
  async getBalances(addresses: ReadonlyArray<string>): Promise<Map<string, string>> {
    const result = new Map<string, string>();
    const uncached: string[] = [];

    for (const addr of addresses) {
      const hit = this.cache.get<string>(`bal:${addr}`);
      if (hit !== undefined) {
        result.set(addr, hit);
      } else {
        uncached.push(addr);
      }
    }

    if (uncached.length === 0) return result;

    if (this.config.chainFamily === 'evm') {
      await this.withFailover(async provider => {
        const evmProvider = provider as EvmProvider;
        const hexBalances = await evmProvider.batch<string>(
          uncached.map(addr => ({ method: 'eth_getBalance', params: [addr, 'latest'] })),
        );
        hexBalances.forEach((hex, i) => {
          const addr = uncached[i]!;
          const balance = BigInt(hex).toString();
          result.set(addr, balance);
          this.cache.set(`bal:${addr}`, balance);
        });
      });
    } else {
      // Non-EVM: fire concurrently, each call going through its own failover
      await Promise.all(
        uncached.map(async addr => {
          const bal = await this.getBalance(addr);
          result.set(addr, bal);
        }),
      );
    }

    return result;
  }

  async getTransactionStatus(txHash: string): Promise<TransactionStatus> {
    const key = `tx:${txHash}`;

    // Cache confirmed/failed terminal states indefinitely within the TTL window;
    // never cache 'pending' so callers get live updates.
    const hit = this.cache.get<TransactionStatus>(key);
    if (hit !== undefined && hit !== 'pending') return hit;

    const status = await this.withFailover(p => p.getTransactionStatus(txHash));
    if (status !== 'pending') this.cache.set(key, status);
    return status;
  }

  async getLatestBlock(): Promise<number> {
    const key = 'blk:latest';
    const hit = this.cache.get<number>(key);
    if (hit !== undefined) return hit;

    const block = await this.withFailover(p => p.getLatestBlock());
    this.cache.set(key, block);
    return block;
  }

  async estimateFees(tx: Transaction): Promise<bigint> {
    // Fee estimates depend on current mempool state; never cache
    return this.withFailover(p => p.estimateFees(tx));
  }

  // ─── Token Balances ──────────────────────────────────────────────────────────

  async getTokenBalance(walletAddress: string, token: TokenInfo): Promise<string> {
    const key = `tok:${walletAddress}:${token.address}${token.issuer !== undefined ? `:${token.issuer}` : ''}`;
    const hit = this.cache.get<string>(key);
    if (hit !== undefined) return hit;

    const balance = await this.withFailover(p => p.getTokenBalance(walletAddress, token));
    this.cache.set(key, balance);
    return balance;
  }

  /**
   * Fetch multiple token balances for one wallet address. On EVM chains, groups
   * uncached tokens into a single JSON-RPC batch call; on other chains falls back
   * to concurrent individual requests.
   */
  async getTokenBalances(
    walletAddress: string,
    tokens: ReadonlyArray<TokenInfo>,
  ): Promise<Map<string, string>> {
    const result = new Map<string, string>();
    const uncached: TokenInfo[] = [];

    for (const token of tokens) {
      const key = `tok:${walletAddress}:${token.address}`;
      const hit = this.cache.get<string>(key);
      if (hit !== undefined) {
        result.set(token.address, hit);
      } else {
        uncached.push(token);
      }
    }

    if (uncached.length === 0) return result;

    if (this.config.chainFamily === 'evm') {
      await this.withFailover(async provider => {
        const evmProvider = provider as EvmProvider;
        const balances = await evmProvider.getTokenBalances(walletAddress, uncached);
        for (const [addr, bal] of balances) {
          result.set(addr, bal);
          this.cache.set(`tok:${walletAddress}:${addr}`, bal);
        }
      });
    } else {
      await Promise.all(
        uncached.map(async token => {
          const bal = await this.getTokenBalance(walletAddress, token);
          result.set(token.address, bal);
        }),
      );
    }

    return result;
  }

  async broadcastTransaction(rawTx: string): Promise<string> {
    // Broadcasts are not idempotent — do not cache or retry on failure
    const node = this.pickNode();
    try {
      const txHash = await node.provider.broadcastTransaction(rawTx);
      this.recover(node);
      return txHash;
    } catch (err) {
      if (err instanceof KnotixNodeDownError) this.penalise(node, false);
      throw err;
    }
  }

  // ─── WebSocket Support (EVM only) ───────────────────────────────────────────

  connectWebSocket(): IKnotixWebSocket {
    if (this.config.chainFamily !== 'evm') {
      throw new Error(`WebSocket subscriptions are only available for EVM chains (got '${this.config.chainFamily}')`);
    }

    const wsUrls = this.config.wsUrls;
    if (wsUrls === undefined || wsUrls.length === 0) {
      throw new Error('Provide at least one WSS URL via NetworkConfig.wsUrls');
    }

    if (this.ws === undefined) {
      this.ws = new EvmWebSocket(wsUrls[0]!);
    }
    return this.ws;
  }

  disconnectWebSocket(): void {
    this.ws?.disconnect();
    this.ws = undefined;
  }

  // ─── Diagnostics ────────────────────────────────────────────────────────────

  getNodeHealth(): NodeHealth[] {
    const now = Date.now();
    return this.nodes.map(n => ({
      url: n.url,
      failures: n.failures,
      healthy: n.backoffUntil <= now,
      backoffRemainingMs: Math.max(0, n.backoffUntil - now),
    }));
  }

  /** Manually force the manager onto the next node in the rotation. */
  rotateNode(): void {
    this.currentIndex = (this.currentIndex + 1) % this.nodes.length;
  }

  clearCache(): void {
    this.cache.clear();
  }

  pruneCache(): void {
    this.cache.prune();
  }
}
