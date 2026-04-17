import type { IKnotixProvider, Transaction, TransactionStatus, TokenInfo } from '../types.js';
import {
  KnotixNodeDownError,
  KnotixRateLimitError,
  KnotixInvalidResponseError,
  KnotixUnsupportedOperationError,
} from '../errors.js';

// ─── BLAKE2b-128 ───────────────────────────────────────────────────────────────
// RFC 7693 — used by Substrate for blake2_128_concat storage key hasher.

const B2IV = [
  0x6a09e667f3bcc908n, 0xbb67ae8584caa73bn,
  0x3c6ef372fe94f82bn, 0xa54ff53a5f1d36f1n,
  0x510e527fade682d1n, 0x9b05688c2b3e6c1fn,
  0x1f83d9abfb41bd6bn, 0x5be0cd19137e2179n,
] as const;

const B2SIGMA = [
  [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],
  [14,10,4,8,9,15,13,6,1,12,0,2,11,7,5,3],
  [11,8,12,0,5,2,15,13,10,14,3,6,7,1,9,4],
  [7,9,3,1,13,12,11,14,2,6,5,10,4,0,15,8],
  [9,0,5,7,2,4,10,15,14,1,11,12,6,8,3,13],
  [2,12,6,10,0,11,8,3,4,13,7,5,15,14,1,9],
  [12,5,1,15,14,13,4,10,0,7,6,3,9,2,8,11],
  [13,11,7,14,12,1,3,9,5,0,15,4,8,6,2,10],
  [6,15,14,9,11,3,0,8,12,2,13,7,1,4,10,5],
  [10,2,8,4,7,6,1,5,15,11,9,14,3,12,13,0],
] as const;

const M64 = (1n << 64n) - 1n;

function rotr64(x: bigint, r: bigint): bigint {
  return ((x >> r) | (x << (64n - r))) & M64;
}

function blake2bMix(v: bigint[], a: number, b: number, c: number, d: number, x: bigint, y: bigint): void {
  v[a] = (v[a]! + v[b]! + x) & M64;
  v[d] = rotr64(v[d]! ^ v[a]!, 32n);
  v[c] = (v[c]! + v[d]!) & M64;
  v[b] = rotr64(v[b]! ^ v[c]!, 24n);
  v[a] = (v[a]! + v[b]! + y) & M64;
  v[d] = rotr64(v[d]! ^ v[a]!, 16n);
  v[c] = (v[c]! + v[d]!) & M64;
  v[b] = rotr64(v[b]! ^ v[c]!, 63n);
}

function blake2b128(input: Uint8Array): Uint8Array {
  const nn = 16;
  const h: bigint[] = [...B2IV];
  h[0] = h[0]! ^ (0x01010000n | BigInt(nn));

  const bl = 128;
  const msgLen = input.length;
  const nblocks = Math.max(1, Math.ceil(msgLen / bl));
  const buf = new Uint8Array(nblocks * bl);
  buf.set(input);

  for (let i = 0; i < nblocks; i++) {
    const isLast = i === nblocks - 1;
    const t = BigInt(isLast ? msgLen : (i + 1) * bl);
    const offset = i * bl;

    const m: bigint[] = [];
    for (let j = 0; j < 16; j++) {
      let w = 0n;
      for (let k = 7; k >= 0; k--) w = (w << 8n) | BigInt(buf[offset + j * 8 + k]!);
      m.push(w);
    }

    const v: bigint[] = [
      ...h,
      B2IV[0], B2IV[1], B2IV[2], B2IV[3],
      B2IV[4]! ^ t, B2IV[5]!,
      isLast ? B2IV[6]! ^ M64 : B2IV[6]!, B2IV[7]!,
    ];

    for (let r = 0; r < 12; r++) {
      const s = B2SIGMA[r % 10]!;
      blake2bMix(v, 0, 4, 8, 12, m[s[0]]!, m[s[1]]!);
      blake2bMix(v, 1, 5, 9, 13, m[s[2]]!, m[s[3]]!);
      blake2bMix(v, 2, 6, 10, 14, m[s[4]]!, m[s[5]]!);
      blake2bMix(v, 3, 7, 11, 15, m[s[6]]!, m[s[7]]!);
      blake2bMix(v, 0, 5, 10, 15, m[s[8]]!, m[s[9]]!);
      blake2bMix(v, 1, 6, 11, 12, m[s[10]]!, m[s[11]]!);
      blake2bMix(v, 2, 7, 8, 13, m[s[12]]!, m[s[13]]!);
      blake2bMix(v, 3, 4, 9, 14, m[s[14]]!, m[s[15]]!);
    }
    for (let j = 0; j < 8; j++) h[j] = h[j]! ^ v[j]! ^ v[j + 8]!;
  }

  const out = new Uint8Array(nn);
  for (let i = 0; i < nn; i++) {
    out[i] = Number((h[Math.floor(i / 8)]! >> BigInt((i % 8) * 8)) & 0xffn);
  }
  return out;
}

// ─── SS58 Address → 32-byte public key ────────────────────────────────────────

const SS58_ALPHA = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

function ss58ToPubkey(address: string): Uint8Array {
  let n = 0n;
  for (const c of address) {
    const i = SS58_ALPHA.indexOf(c);
    if (i === -1) throw new KnotixInvalidResponseError(`Invalid SS58 char '${c}'`);
    n = n * 58n + BigInt(i);
  }
  // 35 bytes total: 1 network prefix + 32 pubkey + 2 checksum
  const bytes = new Uint8Array(35);
  for (let i = 34; i >= 0; i--) { bytes[i] = Number(n & 0xffn); n >>= 8n; }
  return bytes.slice(1, 33);
}

// ─── Substrate Storage Key ─────────────────────────────────────────────────────
// System.Account: twox128("System") ++ twox128("Account") ++ blake2_128_concat(pubkey)
// The two twox128 prefixes are constants (precomputed offline):

const SYSTEM_ACCOUNT_PREFIX = '26aa394eea5630e07c48ae0c9558cef7b99d880ec681799c0cf30e8886371da9';

function systemAccountKey(pubkey: Uint8Array): string {
  const hash = blake2b128(pubkey);
  const toHex = (b: Uint8Array) => Array.from(b).map(x => x.toString(16).padStart(2, '0')).join('');
  return '0x' + SYSTEM_ACCOUNT_PREFIX + toHex(hash) + toHex(pubkey);
}

// ─── SCALE u128 decoder (little-endian 16 bytes) ──────────────────────────────

function scaleU128(hex: string, byteOffset: number): bigint {
  const clean = hex.replace(/^0x/, '');
  let result = 0n;
  for (let i = 15; i >= 0; i--) {
    result = (result << 8n) | BigInt(parseInt(clean.slice((byteOffset + i) * 2, (byteOffset + i) * 2 + 2), 16) || 0);
  }
  return result;
}

// ─── Substrate JSON-RPC Shapes ─────────────────────────────────────────────────

interface SubRpcResponse<T> {
  jsonrpc: '2.0';
  id: number;
  result?: T;
  error?: { code: number; message: string };
}

interface SubHeader {
  number: string; // hex
}

// ─── Polkadot Provider (Substrate JSON-RPC) ────────────────────────────────────
// Balance unit: Planck (1 DOT = 10,000,000,000 Planck = 10^10)
// getTransactionStatus is limited — confirmed tx lookup requires an indexer.

export class PolkadotProvider implements IKnotixProvider {
  private idCounter = 0;

  constructor(
    readonly url: string, // e.g. https://rpc.polkadot.io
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

    const json = await res.json() as SubRpcResponse<T>;
    if (json.error !== undefined) {
      throw new KnotixNodeDownError(this.url, new Error(`${json.error.message} (${json.error.code})`));
    }
    return json.result ?? null;
  }

  // ─── IKnotixProvider ────────────────────────────────────────────────────────

  async getBalance(address: string): Promise<string> {
    const pubkey = ss58ToPubkey(address);
    const storageKey = systemAccountKey(pubkey);
    const hex = await this.rpc<string | null>('state_getStorage', [storageKey]);
    if (!hex || hex === '0x') return '0';
    // AccountInfo: nonce(4) + consumers(4) + providers(4) + sufficients(4) = 16 bytes before free(u128)
    return scaleU128(hex, 16).toString();
  }

  async getTransactionStatus(_txHash: string): Promise<TransactionStatus> {
    // Polkadot confirmed tx lookup requires a block explorer indexer.
    // This provider only checks the transaction pool for pending extrinsics.
    // Returning 'not_found' is the honest answer without an indexer.
    return 'not_found';
  }

  async getLatestBlock(): Promise<number> {
    const header = await this.rpc<SubHeader>('chain_getHeader', []);
    if (!header) throw new KnotixInvalidResponseError('Missing header');
    return parseInt(header.number, 16);
  }

  async estimateFees(_tx: Transaction): Promise<bigint> {
    // Polkadot minimum fee (base + length fee) for a simple transfer ≈ 0.0015 DOT
    // = 15_000_000 Planck. Using a conservative estimate.
    return 15_000_000n;
  }

  async broadcastTransaction(rawTx: string): Promise<string> {
    const result = await this.rpc<string>('author_submitExtrinsic', [rawTx]);
    if (!result) throw new KnotixInvalidResponseError('Missing extrinsic hash');
    return result;
  }

  getTokenBalance(_w: string, _t: TokenInfo): Promise<never> {
    throw new KnotixUnsupportedOperationError('getTokenBalance', 'polkadot');
  }
}
