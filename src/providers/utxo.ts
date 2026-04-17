import type { IKnotixProvider, Transaction, TransactionStatus, TokenInfo } from '../types.js';
import {
  KnotixNodeDownError,
  KnotixRateLimitError,
  KnotixInvalidResponseError,
  KnotixUnsupportedOperationError,
} from '../errors.js';

// ─── Esplora REST Shapes ───────────────────────────────────────────────────────

interface EsploraAddress {
  chain_stats: { funded_txo_sum: number; spent_txo_sum: number };
  mempool_stats: { funded_txo_sum: number; spent_txo_sum: number };
}

interface EsploraTransaction {
  txid: string;
  status: { confirmed: boolean; block_height?: number };
}

// ─── UTXO Provider (Esplora API) ───────────────────────────────────────────────
// Targets Bitcoin and Litecoin via a self-hosted or public Esplora instance.

export class UtxoProvider implements IKnotixProvider {
  constructor(
    readonly url: string,
    private readonly timeoutMs: number = 10_000,
  ) {}

  private async get<T>(path: string): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    let res: Response;
    try {
      res = await fetch(`${this.url}${path}`, { signal: controller.signal });
    } catch (err) {
      throw new KnotixNodeDownError(this.url, err);
    } finally {
      clearTimeout(timer);
    }

    if (res.status === 404) return null as T;
    if (res.status === 429) throw new KnotixRateLimitError(this.url);
    if (!res.ok) throw new KnotixNodeDownError(this.url, new Error(`HTTP ${res.status}`));

    return res.json() as Promise<T>;
  }

  private async getText(path: string): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    let res: Response;
    try {
      res = await fetch(`${this.url}${path}`, { signal: controller.signal });
    } catch (err) {
      throw new KnotixNodeDownError(this.url, err);
    } finally {
      clearTimeout(timer);
    }

    if (res.status === 429) throw new KnotixRateLimitError(this.url);
    if (!res.ok) throw new KnotixNodeDownError(this.url, new Error(`HTTP ${res.status}`));

    return res.text();
  }

  // ─── IKnotixProvider ────────────────────────────────────────────────────────

  async getBalance(address: string): Promise<string> {
    const data = await this.get<EsploraAddress>(`/address/${address}`);
    // Confirmed balance in satoshis, excluding unconfirmed mempool outputs
    const balance =
      data.chain_stats.funded_txo_sum - data.chain_stats.spent_txo_sum;
    return balance.toString();
  }

  async getTransactionStatus(txHash: string): Promise<TransactionStatus> {
    const tx = await this.get<EsploraTransaction | null>(`/tx/${txHash}`);
    if (tx === null || !('txid' in tx)) return 'not_found';
    return tx.status.confirmed ? 'confirmed' : 'pending';
  }

  async getLatestBlock(): Promise<number> {
    const raw = await this.getText('/blocks/tip/height');
    const height = parseInt(raw.trim(), 10);
    if (isNaN(height)) throw new KnotixInvalidResponseError('Invalid block height', raw);
    return height;
  }

  async estimateFees(tx: Transaction): Promise<bigint> {
    // Esplora returns fee rates (sat/vByte) keyed by confirmation target (blocks)
    const feeRates = await this.get<Record<string, number>>('/fee-estimates');

    // Target 3 blocks; fall back to 6-block or a hard-coded floor
    const feeRate = feeRates['3'] ?? feeRates['6'] ?? 10;

    // P2WPKH virtual-byte estimation
    const inputCount = tx.inputs?.length ?? 1;
    const outputCount = tx.outputs?.length ?? 2;
    const vsize = 10 + inputCount * 68 + outputCount * 31;

    return BigInt(Math.ceil(feeRate * vsize));
  }

  async broadcastTransaction(rawTx: string): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    let res: Response;
    try {
      res = await fetch(`${this.url}/tx`, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: rawTx,
        signal: controller.signal,
      });
    } catch (err) {
      throw new KnotixNodeDownError(this.url, err);
    } finally {
      clearTimeout(timer);
    }

    if (res.status === 429) throw new KnotixRateLimitError(this.url);
    if (!res.ok) {
      const detail = await res.text();
      throw new KnotixInvalidResponseError(`Broadcast rejected: ${detail}`);
    }

    // Esplora responds with the txid as plain text on success
    return res.text();
  }

  // ─── Token ──────────────────────────────────────────────────────────────────

  getTokenBalance(_walletAddress: string, _token: TokenInfo): Promise<never> {
    throw new KnotixUnsupportedOperationError('getTokenBalance', 'utxo');
  }
}
