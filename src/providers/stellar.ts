import type { IKnotixProvider, Transaction, TransactionStatus, TokenInfo } from '../types.js';
import {
  KnotixNodeDownError,
  KnotixRateLimitError,
  KnotixInvalidResponseError,
} from '../errors.js';

// ─── Horizon REST Shapes ───────────────────────────────────────────────────────

interface HorizonAccount {
  balances: Array<{
    asset_type: 'native' | 'credit_alphanum4' | 'credit_alphanum12';
    balance: string;
    asset_code?: string;
    asset_issuer?: string;
  }>;
}

interface HorizonTransaction {
  hash: string;
  successful: boolean;
}

interface HorizonLedgersPage {
  _embedded: { records: Array<{ sequence: number }> };
}

interface HorizonFeeStats {
  last_ledger_base_fee: string;
}

// ─── Stellar Provider (Horizon REST API) ──────────────────────────────────────

export class StellarProvider implements IKnotixProvider {
  constructor(
    readonly url: string,
    private readonly timeoutMs: number = 10_000,
  ) {}

  private async get<T>(path: string): Promise<T> {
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

    if (res.status === 404) return null as T;
    if (res.status === 429) throw new KnotixRateLimitError(this.url);
    if (!res.ok) throw new KnotixNodeDownError(this.url, new Error(`HTTP ${res.status}`));

    return res.json() as Promise<T>;
  }

  // ─── IKnotixProvider ────────────────────────────────────────────────────────

  async getBalance(address: string): Promise<string> {
    const account = await this.get<HorizonAccount>(`/accounts/${address}`);
    const native = account.balances.find(b => b.asset_type === 'native');
    if (native === undefined) throw new KnotixInvalidResponseError('No native XLM balance', account);
    // Horizon returns XLM as a decimal string; convert to stroops (1 XLM = 10^7)
    return Math.round(parseFloat(native.balance) * 1e7).toString();
  }

  async getTransactionStatus(txHash: string): Promise<TransactionStatus> {
    const tx = await this.get<HorizonTransaction | null>(`/transactions/${txHash}`);
    if (tx === null) return 'not_found';
    return tx.successful ? 'confirmed' : 'failed';
  }

  async getLatestBlock(): Promise<number> {
    const page = await this.get<HorizonLedgersPage>('/ledgers?order=desc&limit=1');
    const seq = page._embedded.records[0]?.sequence;
    if (seq === undefined) throw new KnotixInvalidResponseError('Cannot parse ledger sequence', page);
    return seq;
  }

  async estimateFees(_tx: Transaction): Promise<bigint> {
    const stats = await this.get<HorizonFeeStats>('/fee_stats');
    // last_ledger_base_fee is in stroops
    return BigInt(stats.last_ledger_base_fee ?? '100');
  }

  async broadcastTransaction(rawTx: string): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    let res: Response;
    try {
      res = await fetch(`${this.url}/transactions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ tx: rawTx }).toString(),
        signal: controller.signal,
      });
    } catch (err) {
      throw new KnotixNodeDownError(this.url, err);
    } finally {
      clearTimeout(timer);
    }

    if (res.status === 429) throw new KnotixRateLimitError(this.url);

    const body = await res.json() as { hash?: string; detail?: string; extras?: { result_codes?: unknown } };

    if (!res.ok) {
      throw new KnotixInvalidResponseError(
        `Broadcast failed: ${body.detail ?? 'unknown error'}`,
        body.extras?.result_codes,
      );
    }

    if (body.hash === undefined) throw new KnotixInvalidResponseError('No hash in response', body);
    return body.hash;
  }

  // ─── Token (Stellar custom assets) ──────────────────────────────────────────

  async getTokenBalance(address: string, token: TokenInfo): Promise<string> {
    const account = await this.get<HorizonAccount>(`/accounts/${address}`);
    const balance = account.balances.find(
      b =>
        b.asset_code === token.address &&
        (token.issuer === undefined || b.asset_issuer === token.issuer),
    );
    if (balance === undefined) return '0';
    // Horizon returns decimal string; convert to stroops (× 10^7)
    return Math.round(parseFloat(balance.balance) * 1e7).toString();
  }
}
