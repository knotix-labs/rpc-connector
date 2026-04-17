import type { IKnotixProvider, Transaction, TransactionStatus, TokenInfo } from '../types.js';
import {
  KnotixNodeDownError,
  KnotixRateLimitError,
  KnotixInvalidResponseError,
  KnotixUnsupportedOperationError,
} from '../errors.js';

// ─── Tezos RPC + TzKT Shapes ───────────────────────────────────────────────────

interface TzktOperation {
  hash: string;
  status: 'applied' | 'failed' | 'backtracked' | 'skipped';
}

interface TezosBlockHeader {
  level: number;
}

// ─── Tezos Provider (Tezos RPC + TzKT indexer for tx lookup) ──────────────────
// Balance unit: mutez (1 XTZ = 1,000,000 mutez)

export class TezosProvider implements IKnotixProvider {
  // TzKT public indexer API (no key required)
  private readonly tzktUrl: string;

  constructor(
    readonly url: string, // e.g. https://mainnet.api.tez.ie
    private readonly timeoutMs: number = 10_000,
  ) {
    this.tzktUrl = 'https://api.tzkt.io';
  }

  private async get<T>(baseUrl: string, path: string): Promise<T | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    let res: Response;
    try {
      res = await fetch(`${baseUrl}${path}`, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
    } catch (err) {
      throw new KnotixNodeDownError(this.url, err);
    } finally {
      clearTimeout(timer);
    }

    if (res.status === 404) return null;
    if (res.status === 429) throw new KnotixRateLimitError(this.url);
    if (!res.ok) throw new KnotixNodeDownError(this.url, new Error(`HTTP ${res.status}`));
    return res.json() as Promise<T>;
  }

  // ─── IKnotixProvider ────────────────────────────────────────────────────────

  async getBalance(address: string): Promise<string> {
    try {
      const balance = await this.get<string>(
        this.url,
        `/chains/main/blocks/head/context/contracts/${address}/balance`,
      );
      return balance ?? '0';
    } catch {
      // Tezos returns an error for un-funded implicit accounts on some nodes; treat as 0
      return '0';
    }
  }

  async getTransactionStatus(txHash: string): Promise<TransactionStatus> {
    try {
      const ops = await this.get<TzktOperation[]>(this.tzktUrl, `/v1/operations/${txHash}`);
      if (ops === null || ops.length === 0) return 'not_found';
      const status = ops[0]!.status;
      if (status === 'applied') return 'confirmed';
      if (status === 'failed' || status === 'backtracked') return 'failed';
      return 'pending';
    } catch {
      // TzKT is a secondary dependency; if it fails, report not_found rather than propagating
      return 'not_found';
    }
  }

  async getLatestBlock(): Promise<number> {
    const header = await this.get<TezosBlockHeader>(this.url, '/chains/main/blocks/head/header');
    if (header === null) throw new KnotixInvalidResponseError('Missing block header');
    return header.level;
  }

  async estimateFees(_tx: Transaction): Promise<bigint> {
    // Tezos minimum fee for simple transfer: 1420 mutez (hard minimum) + manager fee + burn
    // Conservative estimate: 1500 mutez covers most simple transfers
    return 1_500n;
  }

  async broadcastTransaction(rawTx: string): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    let res: Response;
    try {
      res = await fetch(`${this.url}/injection/operation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rawTx),
        signal: controller.signal,
      });
    } catch (err) {
      throw new KnotixNodeDownError(this.url, err);
    } finally {
      clearTimeout(timer);
    }

    if (res.status === 429) throw new KnotixRateLimitError(this.url);
    if (!res.ok) {
      const err = await res.json().catch(() => ({})) as { kind?: string; error?: string };
      throw new KnotixInvalidResponseError(`Broadcast failed: ${err.kind ?? err.error ?? 'unknown'}`, err);
    }

    return (await res.json()) as string; // Returns op hash as a JSON string
  }

  // ─── Token (Tezos FA tokens) ─────────────────────────────────────────────────
  // FA1.2 / FA2 tokens require contract-specific storage reads.
  // TzKT provides a convenient endpoint for token balances.
  // token.address = contract address (KT1...)

  async getTokenBalance(walletAddress: string, token: TokenInfo): Promise<string> {
    interface TzktBalance { balance: string }
    const data = await this.get<TzktBalance[]>(
      this.tzktUrl,
      `/v1/tokens/balances?account=${walletAddress}&token.contract=${token.address}&limit=1`,
    );
    return data?.[0]?.balance ?? '0';
  }
}
