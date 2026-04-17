import type { IKnotixProvider, Transaction, TransactionStatus, TokenInfo } from '../types.js';
import {
  KnotixNodeDownError,
  KnotixRateLimitError,
  KnotixInvalidResponseError,
} from '../errors.js';

// ─── Cosmos LCD REST Shapes ────────────────────────────────────────────────────

interface CosmosBankBalances {
  balances: Array<{ denom: string; amount: string }>;
}

interface CosmosTxResponse {
  tx_response: {
    code: number;
    height: string;
    txhash: string;
  };
}

interface CosmosLatestBlock {
  block: { header: { height: string } };
}

// ─── Cosmos Provider (LCD REST API) ───────────────────────────────────────────
// Balance unit: uatom (1 ATOM = 1,000,000 uatom)
// Works for any Cosmos SDK chain; configured for Cosmos Hub by default.

export class CosmosProvider implements IKnotixProvider {
  constructor(
    readonly url: string, // e.g. https://rest.cosmos.directory/cosmoshub
    private readonly timeoutMs: number = 10_000,
    /** Native denom for getBalance, defaults to 'uatom' */
    private readonly nativeDenom: string = 'uatom',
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
    const data = await this.get<CosmosBankBalances>(
      `/cosmos/bank/v1beta1/balances/${address}?pagination.limit=100`,
    );
    if (data === null) return '0';
    const native = data.balances.find(b => b.denom === this.nativeDenom);
    return native?.amount ?? '0';
  }

  async getTransactionStatus(txHash: string): Promise<TransactionStatus> {
    const data = await this.get<CosmosTxResponse>(`/cosmos/tx/v1beta1/txs/${txHash}`);
    if (data === null) return 'not_found';
    const code = data.tx_response?.code;
    if (code === undefined) return 'not_found';
    return code === 0 ? 'confirmed' : 'failed';
  }

  async getLatestBlock(): Promise<number> {
    const data = await this.get<CosmosLatestBlock>(
      '/cosmos/base/tendermint/v1beta1/blocks/latest',
    );
    if (data === null) throw new KnotixInvalidResponseError('Missing latest block');
    const h = parseInt(data.block.header.height, 10);
    if (isNaN(h)) throw new KnotixInvalidResponseError('Invalid block height', data);
    return h;
  }

  async estimateFees(_tx: Transaction): Promise<bigint> {
    // Cosmos minimum fee ≈ 2500 uatom for simple transfers (typical gas=200000 * 0.0125)
    return 2_500n;
  }

  async broadcastTransaction(rawTx: string): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    let res: Response;
    try {
      res = await fetch(`${this.url}/cosmos/tx/v1beta1/txs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tx_bytes: rawTx, mode: 'BROADCAST_MODE_SYNC' }),
        signal: controller.signal,
      });
    } catch (err) {
      throw new KnotixNodeDownError(this.url, err);
    } finally {
      clearTimeout(timer);
    }

    if (res.status === 429) throw new KnotixRateLimitError(this.url);
    if (!res.ok) throw new KnotixNodeDownError(this.url, new Error(`HTTP ${res.status}`));
    const body = await res.json() as { tx_response?: { txhash?: string; code?: number; raw_log?: string } };
    const txhash = body.tx_response?.txhash;
    if (!txhash) throw new KnotixInvalidResponseError('Missing txhash', body);
    if ((body.tx_response?.code ?? 0) !== 0) {
      throw new KnotixInvalidResponseError(`Broadcast failed: ${body.tx_response?.raw_log ?? 'unknown'}`, body);
    }
    return txhash;
  }

  // ─── Token (IBC / custom denom) ─────────────────────────────────────────────
  // token.address = IBC denom or native denom (e.g. "uatom", "ibc/...")

  async getTokenBalance(walletAddress: string, token: TokenInfo): Promise<string> {
    const data = await this.get<CosmosBankBalances>(
      `/cosmos/bank/v1beta1/balances/${walletAddress}?pagination.limit=200`,
    );
    if (data === null) return '0';
    const entry = data.balances.find(b => b.denom === token.address);
    return entry?.amount ?? '0';
  }
}
