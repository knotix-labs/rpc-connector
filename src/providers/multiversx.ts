import type { IKnotixProvider, Transaction, TransactionStatus, TokenInfo } from '../types.js';
import {
  KnotixNodeDownError,
  KnotixRateLimitError,
  KnotixInvalidResponseError,
} from '../errors.js';

// ─── MultiversX API Shapes ─────────────────────────────────────────────────────

interface MxAccount {
  balance: string;
}

interface MxBlock {
  nonce: number;
}

interface MxTransaction {
  status: 'success' | 'fail' | 'pending' | 'invalid';
}

interface MxTokenBalance {
  balance: string;
  identifier: string;
}

// ─── MultiversX Provider (MultiversX REST API) ────────────────────────────────
// Balance unit: denomination (1 EGLD = 10^18 denomination)
// Docs: https://api.multiversx.com

export class MultiversXProvider implements IKnotixProvider {
  constructor(
    readonly url: string, // e.g. https://api.multiversx.com
    private readonly timeoutMs: number = 10_000,
  ) {}

  private async get<T>(path: string): Promise<T | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    let res: Response;
    try {
      res = await fetch(`${this.url}${path}`, {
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
    const data = await this.get<MxAccount>(`/accounts/${address}`);
    return data?.balance ?? '0';
  }

  async getTransactionStatus(txHash: string): Promise<TransactionStatus> {
    const data = await this.get<MxTransaction>(`/transactions/${txHash}`);
    if (data === null) return 'not_found';
    if (data.status === 'success') return 'confirmed';
    if (data.status === 'fail' || data.status === 'invalid') return 'failed';
    return 'pending';
  }

  async getLatestBlock(): Promise<number> {
    const blocks = await this.get<MxBlock[]>('/blocks?size=1&order=desc');
    const nonce = blocks?.[0]?.nonce;
    if (nonce === undefined) throw new KnotixInvalidResponseError('Missing block nonce');
    return nonce;
  }

  async estimateFees(_tx: Transaction): Promise<bigint> {
    // MultiversX min fee for simple EGLD transfer: 50,000 GasLimit * 1,000 GasPrice = 50,000,000 (in denomination units)
    // = 0.00005 EGLD. Returning in denomination (10^18 base unit).
    return 50_000_000_000_000n; // 0.00005 EGLD = 5 * 10^13 denomination
  }

  async broadcastTransaction(rawTx: string): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    let res: Response;
    try {
      res = await fetch(`${this.url}/transactions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: rawTx,
        signal: controller.signal,
      });
    } catch (err) {
      throw new KnotixNodeDownError(this.url, err);
    } finally {
      clearTimeout(timer);
    }

    if (res.status === 429) throw new KnotixRateLimitError(this.url);
    if (!res.ok) throw new KnotixNodeDownError(this.url, new Error(`HTTP ${res.status}`));
    const body = await res.json() as { txHash?: string; message?: string };
    if (!body.txHash) throw new KnotixInvalidResponseError(`Broadcast failed: ${body.message ?? 'unknown'}`, body);
    return body.txHash;
  }

  // ─── Token (ESDT — MultiversX Standard Digital Token) ─────────────────────
  // token.address = token identifier (e.g. "USDC-c76f1f" or "WEGLD-bd4d79")

  async getTokenBalance(walletAddress: string, token: TokenInfo): Promise<string> {
    const data = await this.get<MxTokenBalance>(
      `/accounts/${walletAddress}/tokens/${token.address}`,
    );
    return data?.balance ?? '0';
  }
}
