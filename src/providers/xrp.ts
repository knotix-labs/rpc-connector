import type { IKnotixProvider, Transaction, TransactionStatus, TokenInfo } from '../types.js';
import {
  KnotixNodeDownError,
  KnotixRateLimitError,
  KnotixInvalidResponseError,
  KnotixUnsupportedOperationError,
} from '../errors.js';

// ─── XRPL REST Shapes ──────────────────────────────────────────────────────────

interface XrplResult<T> {
  result: T & { status: 'success' | 'error'; error?: string };
}

interface XrplAccountInfo {
  account_data: { Balance: string };
  status: 'success' | 'error';
  error?: string;
}

interface XrplTx {
  validated: boolean;
  meta?: { TransactionResult: string };
  status: 'success' | 'error';
  error?: string;
}

interface XrplLedger {
  ledger: { seqNum?: string; ledger_index?: string | number };
  status: 'success' | 'error';
  error?: string;
}

interface XrplFee {
  drops: { open_ledger_fee: string; minimum_fee: string };
  status: 'success' | 'error';
  error?: string;
}

interface XrplAccountLines {
  lines: Array<{ account: string; balance: string; currency: string }>;
  status: 'success' | 'error';
  error?: string;
}

// ─── XRP Provider (XRPL JSON-RPC over HTTP) ────────────────────────────────────
// Balance unit: drops (1 XRP = 1,000,000 drops)

export class XrpProvider implements IKnotixProvider {
  constructor(
    readonly url: string,
    private readonly timeoutMs: number = 10_000,
  ) {}

  private async rpc<T>(method: string, params: Record<string, unknown>[]): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    let res: Response;
    try {
      res = await fetch(this.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ method, params }),
        signal: controller.signal,
      });
    } catch (err) {
      throw new KnotixNodeDownError(this.url, err);
    } finally {
      clearTimeout(timer);
    }

    if (res.status === 429) throw new KnotixRateLimitError(this.url);
    if (!res.ok) throw new KnotixNodeDownError(this.url, new Error(`HTTP ${res.status}`));

    const json = await res.json() as XrplResult<T>;
    const result = json.result as T & { status: 'success' | 'error'; error?: string };
    if (result.status === 'error') {
      const msg = result.error ?? 'Unknown XRPL error';
      if (msg === 'actNotFound' || msg === 'txnNotFound') {
        // These are semantic "not found" errors, not node failures
        return result as unknown as T;
      }
      throw new KnotixNodeDownError(this.url, new Error(msg));
    }
    return result as unknown as T;
  }

  // ─── IKnotixProvider ────────────────────────────────────────────────────────

  async getBalance(address: string): Promise<string> {
    const res = await this.rpc<XrplAccountInfo>('account_info', [
      { account: address, ledger_index: 'validated' },
    ]);
    if (res.error === 'actNotFound') return '0';
    if (!res.account_data?.Balance) throw new KnotixInvalidResponseError('Missing Balance', res);
    return res.account_data.Balance;
  }

  async getTransactionStatus(txHash: string): Promise<TransactionStatus> {
    const res = await this.rpc<XrplTx>('tx', [{ transaction: txHash, binary: false }]);
    if (res.error === 'txnNotFound') return 'not_found';
    if (!res.validated) return 'pending';
    const result = res.meta?.TransactionResult;
    if (result === undefined) return 'confirmed';
    return result === 'tesSUCCESS' ? 'confirmed' : 'failed';
  }

  async getLatestBlock(): Promise<number> {
    const res = await this.rpc<XrplLedger>('ledger', [{ ledger_index: 'validated' }]);
    const seq = res.ledger?.seqNum ?? res.ledger?.ledger_index;
    if (seq === undefined) throw new KnotixInvalidResponseError('Missing ledger sequence', res);
    return Number(seq);
  }

  async estimateFees(_tx: Transaction): Promise<bigint> {
    const res = await this.rpc<XrplFee>('fee', [{}]);
    const fee = res.drops?.open_ledger_fee ?? res.drops?.minimum_fee ?? '12';
    return BigInt(fee);
  }

  async broadcastTransaction(rawTx: string): Promise<string> {
    interface XrplSubmit { tx_json?: { hash: string }; engine_result?: string; status: 'success' | 'error'; error?: string }
    const res = await this.rpc<XrplSubmit>('submit', [{ tx_blob: rawTx }]);
    if (!res.tx_json?.hash) {
      throw new KnotixInvalidResponseError(`Broadcast failed: ${res.engine_result ?? 'unknown'}`, res);
    }
    return res.tx_json.hash;
  }

  // ─── Token (XRPL issued currencies / trust lines) ───────────────────────────

  async getTokenBalance(walletAddress: string, token: TokenInfo): Promise<string> {
    const res = await this.rpc<XrplAccountLines>('account_lines', [
      { account: walletAddress, ledger_index: 'validated' },
    ]);
    if (res.error === 'actNotFound') return '0';

    const line = res.lines?.find(
      l => l.currency === token.address &&
        (token.issuer === undefined || l.account === token.issuer),
    );
    if (line === undefined) return '0';
    // XRPL trust-line balances are decimal strings; return as-is (no raw unit conversion)
    return line.balance;
  }
}
