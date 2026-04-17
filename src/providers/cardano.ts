import type { IKnotixProvider, Transaction, TransactionStatus, TokenInfo } from '../types.js';
import {
  KnotixNodeDownError,
  KnotixRateLimitError,
  KnotixInvalidResponseError,
  KnotixUnsupportedOperationError,
} from '../errors.js';

// ─── Koios REST Shapes ─────────────────────────────────────────────────────────

interface KoiosTip {
  block_no: number;
}

interface KoiosAddressInfo {
  balance: string;
}

interface KoiosTxInfo {
  tx_hash: string;
  block_height: number | null;
  invalid_contract?: boolean;
}

// ─── Cardano Provider (Koios REST API) ────────────────────────────────────────
// Balance unit: lovelace (1 ADA = 1,000,000 lovelace)
// Docs: https://api.koios.rest

export class CardanoProvider implements IKnotixProvider {
  constructor(
    readonly url: string, // e.g. https://api.koios.rest/api/v1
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

    if (res.status === 429) throw new KnotixRateLimitError(this.url);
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
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (err) {
      throw new KnotixNodeDownError(this.url, err);
    } finally {
      clearTimeout(timer);
    }

    if (res.status === 429) throw new KnotixRateLimitError(this.url);
    if (!res.ok) throw new KnotixNodeDownError(this.url, new Error(`HTTP ${res.status}`));
    return res.json() as Promise<T>;
  }

  // ─── IKnotixProvider ────────────────────────────────────────────────────────

  async getBalance(address: string): Promise<string> {
    const rows = await this.post<KoiosAddressInfo[]>('/address_info', { _addresses: [address] });
    return rows[0]?.balance ?? '0';
  }

  async getTransactionStatus(txHash: string): Promise<TransactionStatus> {
    const rows = await this.post<KoiosTxInfo[]>('/tx_info', { _tx_hashes: [txHash] });
    if (rows.length === 0) return 'not_found';
    const tx = rows[0]!;
    if (tx.block_height === null) return 'pending';
    return tx.invalid_contract === true ? 'failed' : 'confirmed';
  }

  async getLatestBlock(): Promise<number> {
    const rows = await this.get<KoiosTip[]>('/tip');
    const block_no = rows[0]?.block_no;
    if (block_no === undefined) throw new KnotixInvalidResponseError('Missing block_no', rows);
    return block_no;
  }

  async estimateFees(_tx: Transaction): Promise<bigint> {
    // Cardano minimum fee = a + b * tx_size_bytes, where a=155381 lovelace, b≈44 lovelace/byte
    // Typical simple transfer (~300 bytes) ≈ 155381 + 44*300 = 168,581 lovelace
    return 170_000n;
  }

  async broadcastTransaction(rawTx: string): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    let res: Response;
    const bytes = Uint8Array.from(
      (rawTx.replace(/^0x/, '').match(/.{2}/g) ?? []).map(b => parseInt(b, 16)),
    );

    try {
      res = await fetch(`${this.url}/submittx`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/cbor' },
        body: bytes,
        signal: controller.signal,
      });
    } catch (err) {
      throw new KnotixNodeDownError(this.url, err);
    } finally {
      clearTimeout(timer);
    }

    if (res.status === 429) throw new KnotixRateLimitError(this.url);
    if (!res.ok) throw new KnotixNodeDownError(this.url, new Error(`HTTP ${res.status}`));
    const txHash = (await res.json()) as string;
    return txHash;
  }

  // ─── Token (Cardano native assets) ──────────────────────────────────────────
  // token.address = policy_id + asset_name_hex (e.g. "lovelace" for ADA)

  async getTokenBalance(walletAddress: string, token: TokenInfo): Promise<string> {
    interface KoiosAsset { asset_list?: Array<{ policy_id: string; asset_name: string; quantity: string }> }
    const rows = await this.post<KoiosAsset[]>('/address_assets', { _addresses: [walletAddress] });
    const assets = rows[0]?.asset_list ?? [];
    const hit = assets.find(a => (a.policy_id + a.asset_name) === token.address);
    return hit?.quantity ?? '0';
  }
}
