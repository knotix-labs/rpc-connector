import type { IKnotixProvider, Transaction, TransactionStatus, TokenInfo } from '../types.js';
import {
  KnotixNodeDownError,
  KnotixRateLimitError,
  KnotixInvalidResponseError,
} from '../errors.js';

interface SolanaRpcResponse<T> {
  jsonrpc: '2.0';
  id: number;
  result?: T;
  error?: { code: number; message: string };
}

// ─── Solana Provider ───────────────────────────────────────────────────────────
// Uses raw JSON-RPC fetch — no @solana/web3.js dependency.

export class SolanaProvider implements IKnotixProvider {
  private idCounter = 0;

  constructor(
    readonly url: string,
    private readonly timeoutMs: number = 10_000,
  ) {}

  private async rpc<T>(method: string, params: unknown[] = []): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    let res: Response;
    try {
      res = await fetch(this.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: ++this.idCounter, method, params }),
        signal: controller.signal,
      });
    } catch (err) {
      throw new KnotixNodeDownError(this.url, err);
    } finally {
      clearTimeout(timer);
    }

    if (res.status === 429) throw new KnotixRateLimitError(this.url);
    if (!res.ok) throw new KnotixNodeDownError(this.url, new Error(`HTTP ${res.status}`));

    const json = await res.json() as SolanaRpcResponse<T>;

    if (json.error !== undefined) {
      const { code, message } = json.error;
      if (code === 429 || /rate.?limit/i.test(message)) throw new KnotixRateLimitError(this.url);
      throw new KnotixInvalidResponseError(`${message} (code ${code})`, json.error);
    }

    return json.result as T;
  }

  // ─── IKnotixProvider ────────────────────────────────────────────────────────

  async getBalance(address: string): Promise<string> {
    const result = await this.rpc<{ value: number }>('getBalance', [
      address,
      { commitment: 'confirmed' },
    ]);
    // Returns lamports (1 SOL = 10^9 lamports)
    return result.value.toString();
  }

  async getTransactionStatus(txHash: string): Promise<TransactionStatus> {
    const result = await this.rpc<{
      value: Array<{
        confirmationStatus?: 'processed' | 'confirmed' | 'finalized';
        err?: unknown;
      } | null>;
    }>('getSignatureStatuses', [[txHash], { searchTransactionHistory: true }]);

    const status = result.value[0];

    if (status === null || status === undefined) return 'not_found';
    if (status.err !== null && status.err !== undefined) return 'failed';
    if (
      status.confirmationStatus === 'confirmed' ||
      status.confirmationStatus === 'finalized'
    )
      return 'confirmed';

    return 'pending';
  }

  async getLatestBlock(): Promise<number> {
    return this.rpc<number>('getSlot', [{ commitment: 'confirmed' }]);
  }

  async estimateFees(_tx: Transaction): Promise<bigint> {
    // Solana charges a flat 5000 lamports per signature plus optional priority fees.
    // A full estimate requires a serialized message; return the baseline here.
    try {
      const result = await this.rpc<{ value: number }>('getFeeForMessage', [
        '',
        { commitment: 'confirmed' },
      ]);
      return BigInt(result.value ?? 5_000);
    } catch {
      return 5_000n;
    }
  }

  async broadcastTransaction(rawTx: string): Promise<string> {
    return this.rpc<string>('sendTransaction', [
      rawTx,
      { encoding: 'base64', preflightCommitment: 'confirmed' },
    ]);
  }

  // ─── Token (SPL) ────────────────────────────────────────────────────────────

  async getTokenBalance(walletAddress: string, token: TokenInfo): Promise<string> {
    // Find the Associated Token Account(s) for this wallet + mint
    const res = await this.rpc<{
      value: Array<{
        account: {
          data: {
            parsed: { info: { tokenAmount: { amount: string } } };
          };
        };
      }>;
    }>('getTokenAccountsByOwner', [
      walletAddress,
      { mint: token.address },
      { encoding: 'jsonParsed' },
    ]);

    // Returns 0 when no token account exists (wallet never received this token)
    const amount = res.value[0]?.account?.data?.parsed?.info?.tokenAmount?.amount;
    return amount ?? '0';
  }
}
