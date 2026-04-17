import type { IKnotixProvider, Transaction, TransactionStatus, TokenInfo } from '../types.js';
import {
  KnotixNodeDownError,
  KnotixRateLimitError,
  KnotixInvalidResponseError,
} from '../errors.js';

// ─── Hedera Mirror Node REST Shapes ───────────────────────────────────────────

interface HederaAccount {
  balance: { balance: number };
}

interface HederaBlocks {
  blocks: Array<{ number: number }>;
}

interface HederaTransactions {
  transactions: Array<{ result: string; consensus_timestamp: string }>;
}

interface HederaTokenBalances {
  tokens: Array<{ token_id: string; balance: number }>;
}

// ─── Hedera Provider (Mirror Node REST API) ────────────────────────────────────
// Balance unit: tinybars (1 HBAR = 100,000,000 tinybars)
// Account IDs: shard.realm.num format (e.g. "0.0.800")
// Docs: https://mainnet-public.mirrornode.hedera.com/api/v1/docs

export class HederaProvider implements IKnotixProvider {
  constructor(
    readonly url: string, // e.g. https://mainnet-public.mirrornode.hedera.com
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
    const data = await this.get<HederaAccount>(`/api/v1/accounts/${address}`);
    return data?.balance?.balance?.toString() ?? '0';
  }

  async getTransactionStatus(txHash: string): Promise<TransactionStatus> {
    const data = await this.get<HederaTransactions>(`/api/v1/transactions/${txHash}`);
    if (data === null || data.transactions.length === 0) return 'not_found';
    const result = data.transactions[0]!.result;
    if (result === 'SUCCESS') return 'confirmed';
    if (result === 'UNKNOWN') return 'pending';
    return 'failed';
  }

  async getLatestBlock(): Promise<number> {
    const data = await this.get<HederaBlocks>('/api/v1/blocks?limit=1&order=desc');
    const block = data?.blocks[0];
    if (block === undefined) throw new KnotixInvalidResponseError('Missing block');
    return block.number;
  }

  async estimateFees(_tx: Transaction): Promise<bigint> {
    // Hedera crypto transfer fee ≈ $0.0001 USD ≈ 1,000–10,000 tinybars depending on HBAR price
    return 10_000n;
  }

  async broadcastTransaction(rawTx: string): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    let res: Response;
    try {
      res = await fetch(`${this.url}/api/v1/transactions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: Uint8Array.from(rawTx.match(/.{2}/g)!.map(b => parseInt(b, 16))),
        signal: controller.signal,
      });
    } catch (err) {
      throw new KnotixNodeDownError(this.url, err);
    } finally {
      clearTimeout(timer);
    }

    if (res.status === 429) throw new KnotixRateLimitError(this.url);
    if (!res.ok) throw new KnotixNodeDownError(this.url, new Error(`HTTP ${res.status}`));
    const body = await res.json() as { transactionId?: string };
    if (!body.transactionId) throw new KnotixInvalidResponseError('Missing transactionId', body);
    return body.transactionId;
  }

  // ─── Token (Hedera Token Service) ────────────────────────────────────────────
  // token.address = HTS token ID (e.g. "0.0.1456986" for USDC on Hedera)

  async getTokenBalance(walletAddress: string, token: TokenInfo): Promise<string> {
    const data = await this.get<HederaTokenBalances>(
      `/api/v1/accounts/${walletAddress}/tokens?token.id=${token.address}&limit=1`,
    );
    return data?.tokens[0]?.balance?.toString() ?? '0';
  }
}
