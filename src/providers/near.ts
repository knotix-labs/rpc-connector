import type { IKnotixProvider, Transaction, TransactionStatus, TokenInfo } from '../types.js';
import {
  KnotixNodeDownError,
  KnotixRateLimitError,
  KnotixInvalidResponseError,
} from '../errors.js';

// ─── NEAR JSON-RPC Shapes ──────────────────────────────────────────────────────

interface NearRpcResponse<T> {
  id: string;
  jsonrpc: '2.0';
  result?: T;
  error?: { code: number; message: string; data?: string };
}

interface NearAccountView {
  amount: string;    // yoctoNEAR as decimal string
  block_height: number;
}

interface NearFinalBlock {
  header: { height: number };
}

interface NearGasPrice {
  gas_price: string;
}

interface NearTxStatus {
  status: Record<string, unknown>;
  transaction: { hash: string };
}

// ─── NEAR Provider (NEAR JSON-RPC) ────────────────────────────────────────────
// Balance unit: yoctoNEAR (1 NEAR = 10^24 yoctoNEAR)
// Transaction lookup requires txHash:senderAccountId format.

export class NearProvider implements IKnotixProvider {
  constructor(
    readonly url: string, // e.g. https://rpc.mainnet.near.org
    private readonly timeoutMs: number = 10_000,
  ) {}

  private async rpc<T>(method: string, params: unknown): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    let res: Response;
    try {
      res = await fetch(this.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 'k', method, params }),
        signal: controller.signal,
      });
    } catch (err) {
      throw new KnotixNodeDownError(this.url, err);
    } finally {
      clearTimeout(timer);
    }

    if (res.status === 429) throw new KnotixRateLimitError(this.url);
    if (!res.ok) throw new KnotixNodeDownError(this.url, new Error(`HTTP ${res.status}`));

    const json = await res.json() as NearRpcResponse<T>;
    if (json.error !== undefined) {
      const msg = json.error.data ?? json.error.message;
      if (/not found|does not exist|doesn.t exist|unknown|UNKNOWN_TRANSACTION/i.test(msg ?? '')) {
        // Return a sentinel for "not found" cases handled by callers
        return null as unknown as T;
      }
      throw new KnotixNodeDownError(this.url, new Error(`${msg} (code ${json.error.code})`));
    }
    if (json.result === undefined) throw new KnotixInvalidResponseError('Missing result', json);
    return json.result;
  }

  // ─── IKnotixProvider ────────────────────────────────────────────────────────

  async getBalance(address: string): Promise<string> {
    const result = await this.rpc<NearAccountView>('query', {
      request_type: 'view_account',
      finality: 'final',
      account_id: address,
    });
    if (result === null) return '0';
    return result.amount;
  }

  /**
   * txHash may be plain txHash or "txHash:senderAccountId".
   * NEAR requires the sender account ID to look up a transaction.
   */
  /**
   * txHash may be plain txHash or "txHash:senderAccountId".
   * NEAR requires the sender account ID to look up a transaction.
   * If the node times out (common for unknown tx), returns 'not_found'.
   */
  async getTransactionStatus(txHash: string): Promise<TransactionStatus> {
    const [hash, sender = 'near'] = txHash.split(':') as [string, string?];

    try {
      const result = await this.rpc<NearTxStatus>('tx', [hash, sender]);
      if (result === null) return 'not_found';
      const statusKeys = Object.keys(result.status);
      if (statusKeys.includes('SuccessValue') || statusKeys.includes('SuccessReceiptId')) return 'confirmed';
      if (statusKeys.includes('Failure')) return 'failed';
      return 'pending';
    } catch {
      // NEAR 'tx' method times out for unknown transactions rather than returning not_found
      return 'not_found';
    }
  }

  async getLatestBlock(): Promise<number> {
    const result = await this.rpc<NearFinalBlock>('block', { finality: 'final' });
    return result.header.height;
  }

  async estimateFees(_tx: Transaction): Promise<bigint> {
    // Gas price in yoctoNEAR per gas unit. Standard tx ≈ 21 * 10^12 gas units.
    const result = await this.rpc<NearGasPrice>('gas_price', [null]);
    return BigInt(result.gas_price) * 21_000_000_000_000n;
  }

  async broadcastTransaction(rawTx: string): Promise<string> {
    interface NearBroadcast { final_execution_status: string; transaction: { hash: string } }
    const result = await this.rpc<NearBroadcast>(
      'broadcast_tx_commit',
      [rawTx], // base64-encoded signed transaction
    );
    if (!result?.transaction?.hash) throw new KnotixInvalidResponseError('Missing tx hash', result);
    return result.transaction.hash;
  }

  // ─── Token (NEP-141 Fungible Tokens) ────────────────────────────────────────
  // token.address = FT contract account ID (e.g. "token.v2.ref-finance.near")

  async getTokenBalance(walletAddress: string, token: TokenInfo): Promise<string> {
    const argsJson = JSON.stringify({ account_id: walletAddress });
    const args = btoa(argsJson);
    const result = await this.rpc<{ result: number[] }>('query', {
      request_type: 'call_function',
      finality: 'final',
      account_id: token.address,
      method_name: 'ft_balance_of',
      args_base64: args,
    });
    if (result === null) return '0';
    // result.result is an array of byte values (UTF-8 JSON string)
    const json = String.fromCharCode(...result.result);
    return JSON.parse(json) as string;
  }
}
