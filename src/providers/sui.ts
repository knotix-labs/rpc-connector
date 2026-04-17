import type { IKnotixProvider, Transaction, TransactionStatus, TokenInfo } from '../types.js';
import {
  KnotixNodeDownError,
  KnotixRateLimitError,
  KnotixInvalidResponseError,
} from '../errors.js';

// ─── Sui JSON-RPC Shapes ───────────────────────────────────────────────────────

interface SuiRpcResponse<T> {
  jsonrpc: '2.0';
  id: number;
  result?: T;
  error?: { code: number; message: string };
}

interface SuiBalance {
  totalBalance: string;
}

interface SuiTxBlock {
  effects?: { status: { status: 'success' | 'failure'; error?: string } };
}

// ─── Sui Provider (Sui JSON-RPC) ──────────────────────────────────────────────
// Balance unit: MIST (1 SUI = 1,000,000,000 MIST)
// Docs: https://docs.sui.io/sui-api-ref

export class SuiProvider implements IKnotixProvider {
  private idCounter = 0;

  constructor(
    readonly url: string, // e.g. https://fullnode.mainnet.sui.io
    private readonly timeoutMs: number = 10_000,
  ) {}

  private async rpc<T>(method: string, params: unknown[]): Promise<T | null> {
    const id = ++this.idCounter;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    let res: Response;
    try {
      res = await fetch(this.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
        signal: controller.signal,
      });
    } catch (err) {
      throw new KnotixNodeDownError(this.url, err);
    } finally {
      clearTimeout(timer);
    }

    if (res.status === 429) throw new KnotixRateLimitError(this.url);
    if (!res.ok) throw new KnotixNodeDownError(this.url, new Error(`HTTP ${res.status}`));

    const json = await res.json() as SuiRpcResponse<T>;
    if (json.error !== undefined) {
      if (json.error.code === -32602 || /not found|does not exist/i.test(json.error.message)) {
        return null;
      }
      throw new KnotixNodeDownError(this.url, new Error(`${json.error.message} (${json.error.code})`));
    }
    return json.result ?? null;
  }

  // ─── IKnotixProvider ────────────────────────────────────────────────────────

  async getBalance(address: string): Promise<string> {
    const result = await this.rpc<SuiBalance>('suix_getBalance', [address, '0x2::sui::SUI']);
    return result?.totalBalance ?? '0';
  }

  async getTransactionStatus(txHash: string): Promise<TransactionStatus> {
    const result = await this.rpc<SuiTxBlock>('sui_getTransactionBlock', [
      txHash,
      { showEffects: true },
    ]);
    if (result === null) return 'not_found';
    const status = result.effects?.status?.status;
    if (status === undefined) return 'pending';
    return status === 'success' ? 'confirmed' : 'failed';
  }

  async getLatestBlock(): Promise<number> {
    // Sui uses checkpoints, not blocks; checkpoint sequence number is the nearest equivalent
    const result = await this.rpc<string>('sui_getLatestCheckpointSequenceNumber', []);
    if (result === null) throw new KnotixInvalidResponseError('Missing checkpoint sequence');
    return Number(result);
  }

  async estimateFees(_tx: Transaction): Promise<bigint> {
    const gasPrice = await this.rpc<string>('suix_getReferenceGasPrice', []);
    const price = BigInt(gasPrice ?? '1000');
    // Typical Sui tx gas budget ≈ 3,000,000 gas units
    return price * 3_000_000n;
  }

  async broadcastTransaction(rawTx: string): Promise<string> {
    interface SuiExecResult { digest: string; effects?: { status?: { status: string } } }
    const result = await this.rpc<SuiExecResult>('sui_executeTransactionBlock', [
      rawTx,
      ['showEffects'],
    ]);
    if (!result?.digest) throw new KnotixInvalidResponseError('Missing digest', result);
    return result.digest;
  }

  // ─── Token (Sui coins / Move object types) ───────────────────────────────────
  // token.address = coin type (e.g. "0x2::sui::SUI" or a custom coin type)

  async getTokenBalance(walletAddress: string, token: TokenInfo): Promise<string> {
    const result = await this.rpc<SuiBalance>('suix_getBalance', [walletAddress, token.address]);
    return result?.totalBalance ?? '0';
  }
}
