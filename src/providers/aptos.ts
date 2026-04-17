import type { IKnotixProvider, Transaction, TransactionStatus, TokenInfo } from '../types.js';
import {
  KnotixNodeDownError,
  KnotixRateLimitError,
  KnotixInvalidResponseError,
} from '../errors.js';

// ─── Aptos REST Shapes ─────────────────────────────────────────────────────────

interface AptosLedger {
  block_height: string;
}

interface AptosCoinStore {
  data: { coin: { value: string } };
}

interface AptosGasEstimate {
  gas_estimate: number;
}

interface AptosTx {
  success?: boolean;
  type?: string;
  vm_status?: string;
}

// ─── Aptos Provider (Aptos REST API v1) ───────────────────────────────────────
// Balance unit: Octa (1 APT = 100,000,000 Octa)
// Docs: https://fullnode.mainnet.aptoslabs.com/v1/spec

export class AptosProvider implements IKnotixProvider {
  constructor(
    readonly url: string, // e.g. https://fullnode.mainnet.aptoslabs.com/v1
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
    const resource = await this.get<AptosCoinStore>(
      `/accounts/${address}/resource/0x1::coin::CoinStore<0x1::aptos_coin::AptosCoin>`,
    );
    return resource?.data?.coin?.value ?? '0';
  }

  async getTransactionStatus(txHash: string): Promise<TransactionStatus> {
    const tx = await this.get<AptosTx>(`/transactions/by_hash/${txHash}`);
    if (tx === null) return 'not_found';
    if (tx.type === 'pending_transaction') return 'pending';
    if (tx.success === undefined) return 'not_found';
    return tx.success ? 'confirmed' : 'failed';
  }

  async getLatestBlock(): Promise<number> {
    const ledger = await this.get<AptosLedger>('/');
    if (ledger === null) throw new KnotixInvalidResponseError('Missing ledger info');
    return parseInt(ledger.block_height, 10);
  }

  async estimateFees(_tx: Transaction): Promise<bigint> {
    const data = await this.get<AptosGasEstimate>('/estimate_gas_price');
    const gasPrice = data?.gas_estimate ?? 100;
    // Standard Aptos transfer: ~10 gas units
    return BigInt(gasPrice) * 10n;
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
    const body = await res.json() as { hash?: string; message?: string };
    if (!body.hash) throw new KnotixInvalidResponseError(`Broadcast failed: ${body.message ?? 'unknown'}`, body);
    return body.hash;
  }

  // ─── Token (Aptos coins — Move CoinStore resource) ──────────────────────────
  // token.address = coin type string (e.g. "0x1::aptos_coin::AptosCoin")

  async getTokenBalance(walletAddress: string, token: TokenInfo): Promise<string> {
    const resource = await this.get<AptosCoinStore>(
      `/accounts/${walletAddress}/resource/0x1::coin::CoinStore<${token.address}>`,
    );
    return resource?.data?.coin?.value ?? '0';
  }
}
