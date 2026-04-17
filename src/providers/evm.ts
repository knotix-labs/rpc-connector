import type {
  IKnotixProvider,
  IKnotixWebSocket,
  Transaction,
  TransactionStatus,
  TokenInfo,
  BlockInfo,
  SubscriptionCallback,
} from '../types.js';
import {
  KnotixNodeDownError,
  KnotixRateLimitError,
  KnotixInvalidResponseError,
} from '../errors.js';

// ─── JSON-RPC Primitives ───────────────────────────────────────────────────────

interface JsonRpcRequest {
  jsonrpc: '2.0';
  id: number;
  method: string;
  params: unknown[];
}

interface JsonRpcResponse<T = unknown> {
  jsonrpc: '2.0';
  id: number;
  result?: T;
  error?: { code: number; message: string; data?: unknown };
}

// ─── EVM Provider ─────────────────────────────────────────────────────────────

export class EvmProvider implements IKnotixProvider {
  private idCounter = 0;

  constructor(
    readonly url: string,
    private readonly timeoutMs: number = 10_000,
  ) {}

  private nextId(): number {
    return ++this.idCounter;
  }

  private async post<T>(payload: JsonRpcRequest | JsonRpcRequest[]): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    let res: Response;
    try {
      res = await fetch(this.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
    } catch (err) {
      throw new KnotixNodeDownError(this.url, err);
    } finally {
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

    return res.json() as Promise<T>;
  }

  private async rpc<T>(method: string, params: unknown[] = []): Promise<T> {
    const body: JsonRpcRequest = { jsonrpc: '2.0', id: this.nextId(), method, params };
    const json = await this.post<JsonRpcResponse<T>>(body);

    if (json.error !== undefined) {
      const { code, message } = json.error;

      if (code === -32005 || /rate.?limit/i.test(message)) {
        throw new KnotixRateLimitError(this.url);
      }

      // Client errors are deterministic — retrying a different node won't help.
      // -32700 Parse error, -32600 Invalid Request, -32601 Method not found, -32602 Invalid params.
      const isClientError = code === -32700 || (code >= -32602 && code <= -32600);
      if (isClientError) {
        throw new KnotixInvalidResponseError(`${message} (code ${code})`, json.error);
      }

      // Everything else (-32603 Internal error, -32000..-32099 server errors, and
      // vendor-specific codes like Cloudflare's -32046) is treated as a transient
      // node failure so the manager can failover to the next URL.
      throw new KnotixNodeDownError(this.url, new Error(`${message} (code ${code})`));
    }

    if (json.result === undefined) {
      throw new KnotixInvalidResponseError('Missing result field', json);
    }

    return json.result;
  }

  /** Send multiple calls in a single HTTP round-trip (JSON-RPC batch). */
  async batch<T>(calls: ReadonlyArray<{ method: string; params: unknown[] }>): Promise<T[]> {
    const bodies: JsonRpcRequest[] = calls.map(c => ({
      jsonrpc: '2.0',
      id: this.nextId(),
      method: c.method,
      params: c.params,
    }));

    const responses = await this.post<JsonRpcResponse<T>[]>(bodies);

    if (!Array.isArray(responses)) {
      // Node returned a single error object instead of a batch array — treat as transient
      const single = responses as unknown as JsonRpcResponse<T>;
      throw new KnotixNodeDownError(this.url, new Error(single.error?.message ?? 'Batch request returned non-array response'));
    }

    // Sort by id to match request order (spec allows any order in batch responses)
    const indexed = new Map(responses.map(r => [r.id, r]));

    return bodies.map(req => {
      const r = indexed.get(req.id);
      if (r === undefined) throw new KnotixInvalidResponseError(`Missing batch response for id ${req.id}`);
      if (r.error !== undefined) {
        const { code, message } = r.error;
        const isClientError = code === -32700 || (code >= -32602 && code <= -32600);
        if (isClientError) throw new KnotixInvalidResponseError(message, r.error);
        throw new KnotixNodeDownError(this.url, new Error(`${message} (code ${code})`));
      }
      return r.result as T;
    });
  }

  // ─── IKnotixProvider ────────────────────────────────────────────────────────

  async getBalance(address: string): Promise<string> {
    const hex = await this.rpc<string>('eth_getBalance', [address, 'latest']);
    return BigInt(hex).toString();
  }

  async getTransactionStatus(txHash: string): Promise<TransactionStatus> {
    const receipt = await this.rpc<{ status: string } | null>(
      'eth_getTransactionReceipt',
      [txHash],
    );

    if (receipt === null) {
      const tx = await this.rpc<unknown | null>('eth_getTransactionByHash', [txHash]);
      return tx !== null ? 'pending' : 'not_found';
    }

    return receipt.status === '0x1' ? 'confirmed' : 'failed';
  }

  async getLatestBlock(): Promise<number> {
    const hex = await this.rpc<string>('eth_blockNumber');
    return parseInt(hex, 16);
  }

  async estimateFees(tx: Transaction): Promise<bigint> {
    const evmTx: Record<string, string> = {};
    if (tx.from !== undefined) evmTx['from'] = tx.from;
    if (tx.to !== undefined) evmTx['to'] = tx.to;
    if (tx.value !== undefined) evmTx['value'] = `0x${tx.value.toString(16)}`;
    if (tx.data !== undefined) evmTx['data'] = tx.data;
    if (tx.gasLimit !== undefined) evmTx['gas'] = `0x${tx.gasLimit.toString(16)}`;

    // Some chains (zkSync Era, etc.) reject eth_estimateGas without a funded from address.
    // Fall back to the standard ETH transfer gas cost so the method stays functional.
    let gas: bigint;
    try {
      const gasHex = await this.rpc<string>('eth_estimateGas', [evmTx, 'latest']);
      gas = BigInt(gasHex);
    } catch {
      gas = 21_000n;
    }

    // Prefer EIP-1559 fee model; fall back to legacy gasPrice
    try {
      const block = await this.rpc<{ baseFeePerGas?: string }>('eth_getBlockByNumber', [
        'latest',
        false,
      ]);
      if (block.baseFeePerGas !== undefined) {
        const baseFee = BigInt(block.baseFeePerGas);
        const priorityFee = 1_500_000_000n; // 1.5 Gwei default tip
        return gas * (baseFee + priorityFee);
      }
    } catch {
      // Chain does not support EIP-1559 — continue to legacy path
    }

    const gasPriceHex = await this.rpc<string>('eth_gasPrice');
    return gas * BigInt(gasPriceHex);
  }

  async broadcastTransaction(rawTx: string): Promise<string> {
    return this.rpc<string>('eth_sendRawTransaction', [rawTx]);
  }

  // ─── Token (ERC-20) ─────────────────────────────────────────────────────────

  // keccak256("balanceOf(address)")[0:4] = 0x70a08231
  private static readonly BALANCE_OF = '70a08231';

  private static encodeBalanceOf(address: string): string {
    const addr = address.toLowerCase().replace(/^0x/, '').padStart(64, '0');
    return `0x${EvmProvider.BALANCE_OF}${addr}`;
  }

  async getTokenBalance(walletAddress: string, token: TokenInfo): Promise<string> {
    const data = EvmProvider.encodeBalanceOf(walletAddress);
    const hex = await this.rpc<string>('eth_call', [
      { to: token.address, data },
      'latest',
    ]);
    return BigInt(hex).toString();
  }

  /** Fetch ERC-20 balances for multiple tokens in a single JSON-RPC batch call. */
  async getTokenBalances(
    walletAddress: string,
    tokens: ReadonlyArray<TokenInfo>,
  ): Promise<Map<string, string>> {
    const data = EvmProvider.encodeBalanceOf(walletAddress);
    const hexBalances = await this.batch<string>(
      tokens.map(t => ({ method: 'eth_call', params: [{ to: t.address, data }, 'latest'] })),
    );
    const map = new Map<string, string>();
    hexBalances.forEach((hex, i) => {
      map.set(tokens[i]!.address, BigInt(hex).toString());
    });
    return map;
  }
}

// ─── EVM WebSocket ─────────────────────────────────────────────────────────────
// Requires a runtime with a global WebSocket (browsers, Node >= 21).

interface WsMessage {
  id?: number;
  result?: unknown;
  error?: { code: number; message: string };
  method?: string;
  params?: { subscription: string; result: unknown };
}

export class EvmWebSocket implements IKnotixWebSocket {
  private ws!: WebSocket;
  private idCounter = 0;
  private reconnectTimer?: ReturnType<typeof setTimeout>;
  private readonly callbacks = new Map<string, SubscriptionCallback>();
  private readonly pending = new Map<
    number,
    { resolve: (v: unknown) => void; reject: (e: unknown) => void }
  >();

  constructor(private readonly wsUrl: string) {
    this.connect();
  }

  private connect(): void {
    this.ws = new WebSocket(this.wsUrl);

    this.ws.addEventListener('message', (event: MessageEvent<string>) => {
      const msg = JSON.parse(event.data) as WsMessage;

      if ('id' in msg && msg.id !== undefined) {
        const deferred = this.pending.get(msg.id);
        if (deferred === undefined) return;
        this.pending.delete(msg.id);
        if (msg.error !== undefined) {
          deferred.reject(new KnotixInvalidResponseError(msg.error.message));
        } else {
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

  private sendWs<T>(method: string, params: unknown[]): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const id = ++this.idCounter;
      this.pending.set(id, {
        resolve: v => resolve(v as T),
        reject,
      });
      this.ws.send(JSON.stringify({ jsonrpc: '2.0', id, method, params }));
    });
  }

  async subscribeToNewBlocks(cb: SubscriptionCallback<BlockInfo>): Promise<string> {
    const subId = await this.sendWs<string>('eth_subscribe', ['newHeads']);
    this.callbacks.set(subId, cb as SubscriptionCallback);
    return subId;
  }

  async subscribeToAddress(
    address: string,
    cb: SubscriptionCallback<unknown>,
  ): Promise<string> {
    const subId = await this.sendWs<string>('eth_subscribe', ['logs', { address }]);
    this.callbacks.set(subId, cb);
    return subId;
  }

  async unsubscribe(subscriptionId: string): Promise<void> {
    await this.sendWs<boolean>('eth_unsubscribe', [subscriptionId]);
    this.callbacks.delete(subscriptionId);
  }

  disconnect(): void {
    clearTimeout(this.reconnectTimer);
    // Prevent the close handler from scheduling a reconnect
    this.ws.removeEventListener('close', this.connect);
    this.ws.close();
  }
}
