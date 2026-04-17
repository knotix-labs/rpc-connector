import type { IKnotixProvider, Transaction, TransactionStatus, TokenInfo } from '../types.js';
import {
  KnotixNodeDownError,
  KnotixRateLimitError,
  KnotixInvalidResponseError,
} from '../errors.js';

// ─── Algod / Indexer REST Shapes ───────────────────────────────────────────────

interface AlgodAccount {
  amount: number;
  assets?: Array<{ 'asset-id': number; amount: number }>;
}

interface AlgodStatus {
  'last-round': number;
}

interface AlgodTxParams {
  'min-fee': number;
  fee: number;
}

interface AlgodPendingTx {
  'confirmed-round'?: number;
  'pool-error'?: string;
}

interface IndexerTx {
  transaction?: {
    id: string;
    'confirmed-round'?: number;
    'closing-amount'?: number;
  };
}

// ─── Algorand Provider (Algod + optional Indexer) ────────────────────────────
// Balance unit: microAlgos (1 ALGO = 1,000,000 microAlgos)
// rpcUrls[0] = algod API (e.g. https://mainnet-api.algonode.cloud)
// Indexer is derived from algod URL by replacing "-api." with "-idx."

export class AlgorandProvider implements IKnotixProvider {
  private readonly indexerUrl: string;

  constructor(
    readonly url: string,
    private readonly timeoutMs: number = 10_000,
  ) {
    // Auto-derive indexer URL for algonode.cloud endpoints
    this.indexerUrl = url.replace('-api.', '-idx.').replace('/algod', '/indexer');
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

    // 404 = not found; 400/422 = invalid tx format (treat as not found for tx queries)
    if (res.status === 404 || res.status === 400 || res.status === 422) return null;
    if (res.status === 429) throw new KnotixRateLimitError(this.url);
    if (!res.ok) throw new KnotixNodeDownError(this.url, new Error(`HTTP ${res.status}`));
    return res.json() as Promise<T>;
  }

  // ─── IKnotixProvider ────────────────────────────────────────────────────────

  async getBalance(address: string): Promise<string> {
    const data = await this.get<AlgodAccount>(this.url, `/v2/accounts/${address}`);
    if (data === null) return '0';
    return data.amount.toString();
  }

  async getTransactionStatus(txHash: string): Promise<TransactionStatus> {
    // Try algod pending transactions first
    const pending = await this.get<AlgodPendingTx>(this.url, `/v2/transactions/pending/${txHash}`);
    if (pending !== null) {
      if ((pending['pool-error'] ?? '') !== '') return 'failed';
      if (pending['confirmed-round'] !== undefined) return 'confirmed';
      return 'pending';
    }

    // Fall back to indexer for confirmed transactions
    const indexed = await this.get<IndexerTx>(this.indexerUrl, `/v2/transactions/${txHash}`);
    if (indexed === null || indexed.transaction === undefined) return 'not_found';
    return indexed.transaction['confirmed-round'] !== undefined ? 'confirmed' : 'pending';
  }

  async getLatestBlock(): Promise<number> {
    const data = await this.get<AlgodStatus>(this.url, '/v2/status');
    if (data === null) throw new KnotixInvalidResponseError('Missing status');
    return data['last-round'];
  }

  async estimateFees(_tx: Transaction): Promise<bigint> {
    const data = await this.get<AlgodTxParams>(this.url, '/v2/transactions/params');
    if (data === null) return 1_000n;
    return BigInt(data['min-fee'] ?? data.fee ?? 1_000);
  }

  async broadcastTransaction(rawTx: string): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    const bytes = Uint8Array.from(
      (rawTx.replace(/^0x/, '').match(/.{2}/g) ?? []).map(b => parseInt(b, 16)),
    );

    let res: Response;
    try {
      res = await fetch(`${this.url}/v2/transactions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-binary' },
        body: bytes,
        signal: controller.signal,
      });
    } catch (err) {
      throw new KnotixNodeDownError(this.url, err);
    } finally {
      clearTimeout(timer);
    }

    if (res.status === 429) throw new KnotixRateLimitError(this.url);
    if (!res.ok) throw new KnotixNodeDownError(this.url, new Error(`HTTP ${res.status}`));
    const body = await res.json() as { txId?: string };
    if (!body.txId) throw new KnotixInvalidResponseError('Missing txId', body);
    return body.txId;
  }

  // ─── Token (ASA — Algorand Standard Asset) ──────────────────────────────────
  // token.address = ASA ID as a numeric string (e.g. "31566704" for USDC)

  async getTokenBalance(walletAddress: string, token: TokenInfo): Promise<string> {
    const data = await this.get<AlgodAccount>(this.url, `/v2/accounts/${walletAddress}`);
    if (data === null || data.assets === undefined) return '0';
    const asaId = Number(token.address);
    const entry = data.assets.find(a => a['asset-id'] === asaId);
    return entry?.amount.toString() ?? '0';
  }
}
