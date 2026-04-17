import type { IKnotixProvider, Transaction, TransactionStatus, TokenInfo } from '../types.js';
import {
  KnotixNodeDownError,
  KnotixRateLimitError,
  KnotixUnsupportedOperationError,
} from '../errors.js';

// ─── BlockCypher Shapes ────────────────────────────────────────────────────────

interface BcyChain {
  height: number;
  medium_fee_per_kb?: number;
  low_fee_per_kb?: number;
}

interface BcyAddrBalance {
  final_balance: number;
  balance: number;
}

interface BcyTx {
  confirmations: number;
  double_spend?: boolean;
}

// ─── Dogecoin Provider (BlockCypher REST API) ──────────────────────────────────
// Balance unit: satoshis (1 DOGE = 100,000,000 satoshis)
// Docs: https://www.blockcypher.com/dev/dogecoin/

export class DogeProvider implements IKnotixProvider {
  constructor(
    readonly url: string, // e.g. https://api.blockcypher.com/v1/doge/main
    private readonly timeoutMs: number = 10_000,
  ) {}

  private async get<T>(path: string): Promise<T | null> {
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

    if (res.status === 404) return null;
    if (res.status === 429) throw new KnotixRateLimitError(this.url);
    if (!res.ok) throw new KnotixNodeDownError(this.url, new Error(`HTTP ${res.status}`));
    return res.json() as Promise<T>;
  }

  // ─── IKnotixProvider ────────────────────────────────────────────────────────

  async getBalance(address: string): Promise<string> {
    const data = await this.get<BcyAddrBalance>(`/addrs/${address}/balance`);
    if (data === null) return '0';
    return data.final_balance.toString();
  }

  async getTransactionStatus(txHash: string): Promise<TransactionStatus> {
    const tx = await this.get<BcyTx>(`/txs/${txHash}`);
    if (tx === null) return 'not_found';
    if (tx.double_spend === true) return 'failed';
    return tx.confirmations > 0 ? 'confirmed' : 'pending';
  }

  async getLatestBlock(): Promise<number> {
    const chain = await this.get<BcyChain>('');
    if (chain === null || chain.height === undefined) {
      throw new KnotixNodeDownError(this.url, new Error('Missing block height'));
    }
    return chain.height;
  }

  async estimateFees(_tx: Transaction): Promise<bigint> {
    const chain = await this.get<BcyChain>('');
    if (chain === null) return 1_000_000n; // 0.01 DOGE fallback
    const feePerKb = chain.medium_fee_per_kb ?? chain.low_fee_per_kb ?? 100_000_000;
    // Typical DOGE tx ≈ 226 bytes
    return BigInt(Math.ceil((feePerKb * 226) / 1000));
  }

  async broadcastTransaction(rawTx: string): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    let res: Response;
    try {
      res = await fetch(`${this.url}/txs/push`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tx: rawTx }),
        signal: controller.signal,
      });
    } catch (err) {
      throw new KnotixNodeDownError(this.url, err);
    } finally {
      clearTimeout(timer);
    }

    if (res.status === 429) throw new KnotixRateLimitError(this.url);
    if (!res.ok) throw new KnotixNodeDownError(this.url, new Error(`HTTP ${res.status}`));
    const body = await res.json() as { tx?: { hash: string } };
    if (!body.tx?.hash) throw new KnotixNodeDownError(this.url, new Error('No tx hash in broadcast response'));
    return body.tx.hash;
  }

  getTokenBalance(_w: string, _t: TokenInfo): Promise<never> {
    throw new KnotixUnsupportedOperationError('getTokenBalance', 'doge');
  }
}
