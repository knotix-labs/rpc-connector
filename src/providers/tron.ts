import type { IKnotixProvider, Transaction, TransactionStatus, TokenInfo } from '../types.js';
import {
  KnotixNodeDownError,
  KnotixRateLimitError,
  KnotixInvalidResponseError,
} from '../errors.js';

// ─── TronGrid REST Shapes ──────────────────────────────────────────────────────

interface TronAccountResponse {
  data: Array<{ balance?: number }>;
  success?: boolean;
  error?: string;
}

interface TronBlock {
  block_header: { raw_data: { number: number } };
}

interface TronTxById {
  txID?: string;
  ret?: Array<{ contractRet?: string }>;
}

interface TronBroadcastResponse {
  result: boolean;
  txid?: string;
  message?: string;
}

// ─── Address Utilities ─────────────────────────────────────────────────────────

const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

/**
 * Decode a Tron base58check address and return it as a 64-char hex string
 * suitable for ABI-encoding (32 bytes, 12 zero-padding bytes + 20-byte address).
 *
 * Tron encodes: [version=0x41][20-byte addr][4-byte checksum] → base58(25 bytes).
 * We strip the version byte and checksum, leaving the 20-byte address, then
 * left-pad to 32 bytes.
 */
function tronAddressToAbiParam(address: string): string {
  let n = 0n;
  for (const char of address) {
    const idx = BASE58.indexOf(char);
    if (idx === -1) throw new Error(`Invalid base58 character '${char}' in Tron address`);
    n = n * 58n + BigInt(idx);
  }
  // Convert to hex, ensure 50 chars (25 bytes = version + 20-byte addr + 4 checksum)
  let hex = n.toString(16);
  while (hex.length < 50) hex = '0' + hex;
  // Bytes 1–20 (hex chars 2–41): the 20-byte address without version byte
  return hex.slice(2, 42).padStart(64, '0');
}

// ─── Tron Provider (TronGrid HTTP API) ────────────────────────────────────────
// Docs: https://developers.tron.network/reference/background
// Balance unit: SUN  (1 TRX = 1_000_000 SUN)

export class TronProvider implements IKnotixProvider {
  constructor(
    readonly url: string,          // e.g. https://api.trongrid.io
    private readonly timeoutMs: number = 10_000,
    private readonly apiKey?: string, // optional TronGrid API key for higher rate limits
  ) {}

  private headers(): Record<string, string> {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (this.apiKey !== undefined) h['TRONGRID-API-Key'] = this.apiKey;
    return h;
  }

  private async get<T>(path: string): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    let res: Response;
    try {
      res = await fetch(`${this.url}${path}`, {
        headers: this.headers(),
        signal: controller.signal,
      });
    } catch (err) {
      throw new KnotixNodeDownError(this.url, err);
    } finally {
      clearTimeout(timer);
    }

    if (res.status === 429) throw new KnotixRateLimitError(this.url);

    // 4xx errors are client mistakes (bad address, bad param) — not retryable.
    if (res.status >= 400 && res.status < 500) {
      const body = await res.json().catch(() => ({})) as { error?: string };
      throw new KnotixInvalidResponseError(body.error ?? `HTTP ${res.status}`);
    }

    if (!res.ok) throw new KnotixNodeDownError(this.url, new Error(`HTTP ${res.status}`));

    return res.json() as Promise<T>;
  }

  private async post<T>(path: string, body: unknown): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    let res: Response;
    try {
      res = await fetch(`${this.url}${path}`, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (err) {
      throw new KnotixNodeDownError(this.url, err);
    } finally {
      clearTimeout(timer);
    }

    if (res.status === 429) throw new KnotixRateLimitError(this.url);

    if (res.status >= 400 && res.status < 500) {
      const errBody = await res.json().catch(() => ({})) as { Error?: string; error?: string };
      throw new KnotixInvalidResponseError(errBody.Error ?? errBody.error ?? `HTTP ${res.status}`);
    }

    if (!res.ok) throw new KnotixNodeDownError(this.url, new Error(`HTTP ${res.status}`));

    return res.json() as Promise<T>;
  }

  // ─── IKnotixProvider ────────────────────────────────────────────────────────

  async getBalance(address: string): Promise<string> {
    const res = await this.get<TronAccountResponse>(`/v1/accounts/${address}`);

    // TronGrid returns success:false with an error field for invalid addresses.
    if (res.success === false) {
      throw new KnotixInvalidResponseError(res.error ?? 'Invalid account address');
    }

    // Empty data array = account exists but has never received TRX
    const balance = res.data[0]?.balance ?? 0;
    return balance.toString();
  }

  async getTransactionStatus(txHash: string): Promise<TransactionStatus> {
    // POST /wallet/gettransactionbyid returns {} for unknown tx, tx object if found.
    const tx = await this.post<TronTxById>('/wallet/gettransactionbyid', { value: txHash });

    if (tx.txID === undefined) return 'not_found';

    // ret[0].contractRet: SUCCESS | FAILED | OUT_OF_ENERGY | OUT_OF_TIME | ...
    const contractRet = tx.ret?.[0]?.contractRet;
    if (contractRet === undefined || contractRet === 'SUCCESS') return 'confirmed';
    return 'failed';
  }

  async getLatestBlock(): Promise<number> {
    const block = await this.post<TronBlock>('/wallet/getnowblock', {});
    const num = block.block_header?.raw_data?.number;
    if (num === undefined) throw new KnotixInvalidResponseError('Missing block number', block);
    return num;
  }

  async estimateFees(_tx: Transaction): Promise<bigint> {
    // TRX transfers cost ~267 bandwidth. Without frozen TRX, each bandwidth point
    // costs 1000 SUN. Simple transfer minimum ≈ 267_000 SUN (0.267 TRX).
    return 267_000n;
  }

  // ─── Token (TRC-20) ─────────────────────────────────────────────────────────

  async getTokenBalance(walletAddress: string, token: TokenInfo): Promise<string> {
    const res = await this.post<{ constant_result?: string[] }>(
      '/wallet/triggerconstantcontract',
      {
        owner_address: walletAddress,
        contract_address: token.address,
        function_selector: 'balanceOf(address)',
        // ABI-encode the wallet address as a 32-byte (64 hex char) parameter
        parameter: tronAddressToAbiParam(walletAddress),
        visible: true, // accept base58 for owner/contract fields
      },
    );
    const hex = res.constant_result?.[0];
    if (!hex || hex === '0'.repeat(64)) return '0';
    return BigInt(`0x${hex}`).toString();
  }

  async broadcastTransaction(rawTx: string): Promise<string> {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawTx);
    } catch {
      throw new KnotixInvalidResponseError('Tron rawTx must be a JSON-serialised signed transaction object');
    }

    const res = await this.post<TronBroadcastResponse>('/wallet/broadcasttransaction', parsed);
    if (!res.result || res.txid === undefined) {
      throw new KnotixInvalidResponseError(`Broadcast failed: ${res.message ?? 'unknown error'}`, res);
    }
    return res.txid;
  }
}
