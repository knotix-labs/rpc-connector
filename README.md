# @knotix-labs/rpc-connector

Unified, zero-dependency TypeScript library for interacting with 34 blockchains through their RPC nodes.  
One interface. Automatic failover. Built-in caching. WebSocket subscriptions.

---

## Features

- **Single interface** — `IKnotixProvider` works identically across all 17 supported chain families
- **34 chains out of the box** — 17 EVM networks + 17 heterogeneous protocols
- **Multi-node failover** — pass an array of RPC URLs; `KnotixManager` rotates automatically with exponential back-off
- **JSON-RPC batching** — `getBalances([...])` collapses N EVM balance lookups into one HTTP round-trip
- **Token balances** — ERC-20, SPL, TRC-20, XRP trust-lines, Stellar assets, Koios native assets, IBC denoms, ASA, NEP-141, Coin objects, CoinStore resources, Polkadot not supported, FA1.2/FA2, HTS, ESDT
- **TTL cache** — configurable in-memory cache prevents redundant network hits
- **WebSocket subscriptions** — real-time block and address-log monitoring on EVM chains via `eth_subscribe`
- **Typed errors** — cryptic RPC failures become `KnotixNodeDownError`, `KnotixRateLimitError`, etc.
- **Zero runtime dependencies** — uses native `fetch` and `WebSocket`; no axios, no ethers, no viem

---

## Requirements

- **Node.js ≥ 21** (native `fetch` + `WebSocket` globals required)
- **TypeScript ≥ 5.4** (dev only)

---

## Installation

```bash
npm install @knotix-labs/rpc-connector
```

---

## Quick Start

```typescript
import { KnotixManager } from '@knotix-labs/rpc-connector';

// ── Ethereum (any EVM chain) ──────────────────────────────────────────────────
const eth = new KnotixManager({
  name: 'Ethereum Mainnet',
  chainFamily: 'evm',
  chainId: 1,
  nativeCurrency: 'ETH',
  rpcUrls: [
    'https://rpc.ankr.com/eth',
    'https://ethereum.publicnode.com', // automatic failover
  ],
  wsUrls: ['wss://mainnet.gateway.tenderly.co'],
  cacheTime: 7_000,
  maxRetries: 3,
});

const balance = await eth.getBalance('0xde0B295669a9FD93d5F28D9Ec85E40f4cb697BAe');
console.log(balance); // wei as string, e.g. "1230000000000000000"

// ── ERC-20 token balance ──────────────────────────────────────────────────────
const usdt = await eth.getTokenBalance('0xBE0eB53F46cd790Cd13851d5EFf43D12404d33E8', {
  address: '0xdAC17F958D2ee523a2206206994597C13D831ec7', // USDT
  symbol: 'USDT',
  decimals: 6,
});

// ── Batch balance fetch (single HTTP round-trip on EVM) ───────────────────────
const balances = await eth.getBalances([
  '0xAddress1...',
  '0xAddress2...',
  '0xAddress3...',
]);
for (const [addr, wei] of balances) {
  console.log(addr, BigInt(wei) / 10n ** 18n, 'ETH');
}

// ── Solana ────────────────────────────────────────────────────────────────────
const sol = new KnotixManager({
  name: 'Solana Mainnet',
  chainFamily: 'solana',
  nativeCurrency: 'SOL',
  rpcUrls: ['https://api.mainnet-beta.solana.com'],
});

const lamports = await sol.getBalance('Vote111111111111111111111111111111111111111');
const slot = await sol.getLatestBlock();

// SPL token balance
const spl = await sol.getTokenBalance('WALLET_ADDRESS', {
  address: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', // USDC mint
  symbol: 'USDC',
});

// ── Bitcoin ───────────────────────────────────────────────────────────────────
const btc = new KnotixManager({
  name: 'Bitcoin Mainnet',
  chainFamily: 'utxo',
  nativeCurrency: 'BTC',
  rpcUrls: ['https://blockstream.info/api'],
});

const satoshis = await btc.getBalance('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa');

// ── NEAR Protocol ─────────────────────────────────────────────────────────────
const near = new KnotixManager({
  name: 'NEAR Mainnet',
  chainFamily: 'near',
  nativeCurrency: 'NEAR',
  rpcUrls: ['https://rpc.mainnet.near.org', 'https://near.lava.build'],
});

const yocto = await near.getBalance('near');
// Tx lookup: pass "txHash:senderAccountId" for NEAR
const txStatus = await near.getTransactionStatus('TX_HASH:sender.near');
```

---

## Supported Chains

### EVM Networks (17)

| Chain | `chainFamily` | Chain ID | Currency | Balance Unit |
|---|---|---|---|---|
| Ethereum | `evm` | 1 | ETH | wei (10⁻¹⁸ ETH) |
| BNB Smart Chain | `evm` | 56 | BNB | wei (10⁻¹⁸ BNB) |
| Polygon | `evm` | 137 | POL | wei (10⁻¹⁸ POL) |
| Avalanche C-Chain | `evm` | 43114 | AVAX | wei (10⁻¹⁸ AVAX) |
| Arbitrum One | `evm` | 42161 | ETH | wei |
| Optimism | `evm` | 10 | ETH | wei |
| Base | `evm` | 8453 | ETH | wei |
| Fantom Opera | `evm` | 250 | FTM | wei |
| Cronos | `evm` | 25 | CRO | wei |
| Gnosis Chain | `evm` | 100 | xDAI | wei |
| Celo | `evm` | 42220 | CELO | wei |
| Moonbeam | `evm` | 1284 | GLMR | wei |
| Aurora (NEAR EVM) | `evm` | 1313161554 | ETH | wei |
| zkSync Era | `evm` | 324 | ETH | wei |
| Linea | `evm` | 59144 | ETH | wei |
| Scroll | `evm` | 534352 | ETH | wei |
| Mantle | `evm` | 5000 | MNT | wei |

### Non-EVM Networks (17)

| Chain | `chainFamily` | Currency | Balance Unit | API |
|---|---|---|---|---|
| Solana | `solana` | SOL | lamports (10⁻⁹ SOL) | Solana JSON-RPC |
| Bitcoin | `utxo` | BTC | satoshis (10⁻⁸ BTC) | Esplora REST |
| Litecoin | `utxo` | LTC | satoshis | Esplora REST |
| Dogecoin | `doge` | DOGE | satoshis | BlockCypher REST |
| Stellar | `stellar` | XLM | stroops (10⁻⁷ XLM) | Horizon REST |
| Tron | `tron` | TRX | SUN (10⁻⁶ TRX) | TronGrid REST |
| XRP Ledger | `xrp` | XRP | drops (10⁻⁶ XRP) | XRPL JSON-RPC |
| Cardano | `cardano` | ADA | lovelace (10⁻⁶ ADA) | Koios REST |
| Cosmos Hub | `cosmos` | ATOM | uatom (10⁻⁶ ATOM) | Cosmos LCD REST |
| Algorand | `algorand` | ALGO | microAlgos (10⁻⁶ ALGO) | Algod REST |
| NEAR Protocol | `near` | NEAR | yoctoNEAR (10⁻²⁴ NEAR) | NEAR JSON-RPC |
| Sui | `sui` | SUI | MIST (10⁻⁹ SUI) | Sui JSON-RPC |
| Aptos | `aptos` | APT | Octa (10⁻⁸ APT) | Aptos REST v1 |
| Polkadot | `polkadot` | DOT | Planck (10⁻¹⁰ DOT) | Substrate JSON-RPC |
| Tezos | `tezos` | XTZ | mutez (10⁻⁶ XTZ) | Tezos RPC + TzKT |
| Hedera | `hedera` | HBAR | tinybars (10⁻⁸ HBAR) | Hedera Mirror Node |
| MultiversX | `multiversx` | EGLD | denomination (10⁻¹⁸ EGLD) | MultiversX REST |

---

## `NetworkConfig` Reference

```typescript
interface NetworkConfig {
  name: string;                          // Human-readable label
  chainFamily: ChainFamily;             // Protocol family — see table above
  rpcUrls: ReadonlyArray<string>;       // Ordered list of HTTP endpoints
  wsUrls?: ReadonlyArray<string>;       // WebSocket endpoints (EVM only)
  chainId?: number;                     // EVM chain ID
  nativeCurrency?: string;             // Ticker, e.g. 'ETH', 'SOL'
  utxoApi?: 'esplora' | 'blockbook';   // UTXO API flavour (default: 'esplora')
  requestTimeout?: number;             // Per-request timeout ms (default: 10_000)
  maxRetries?: number;                 // Max failover attempts (default: 3)
  cacheTime?: number;                  // Cache TTL ms (default: 7_000)
}
```

---

## `IKnotixProvider` — Core API

All 17 providers and `KnotixManager` implement this interface.

### `getBalance(address)`

```typescript
getBalance(address: string): Promise<string>
```

Returns the native balance as a raw integer string in the chain's smallest unit (see table above).  
Returns `'0'` for unfunded or non-existent accounts — never throws for "not found".

```typescript
const wei = await manager.getBalance('0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045');
const eth = Number(wei) / 1e18;
```

### `getTransactionStatus(txHash)`

```typescript
getTransactionStatus(txHash: string): Promise<TransactionStatus>
// 'pending' | 'confirmed' | 'failed' | 'not_found'
```

| Status | Meaning |
|---|---|
| `'confirmed'` | Transaction is included in a finalized block |
| `'failed'` | Transaction was reverted / rejected on-chain |
| `'pending'` | Transaction is in the mempool / pool but not yet mined |
| `'not_found'` | Hash is unknown to the node |

> **NEAR**: Pass `"txHash:senderAccountId"` — NEAR RPC requires the sender for lookup.  
> **Polkadot**: Always returns `'not_found'` — on-chain tx lookup requires an external indexer.

### `getLatestBlock()`

```typescript
getLatestBlock(): Promise<number>
```

Returns the latest confirmed block / slot / round / ledger sequence number.

### `estimateFees(tx)`

```typescript
estimateFees(tx: Transaction): Promise<bigint>
```

Returns the estimated total fee in the chain's smallest unit.

```typescript
interface Transaction {
  from?: string;
  to?: string;
  value?: bigint;
  data?: string;
  gasLimit?: bigint;          // EVM
  gasPrice?: bigint;          // EVM legacy
  maxFeePerGas?: bigint;      // EVM EIP-1559
  maxPriorityFeePerGas?: bigint;
  nonce?: number;
  chainId?: number;
  inputs?: ReadonlyArray<{ txid: string; vout: number }>;   // UTXO
  outputs?: ReadonlyArray<{ address: string; value: bigint }>; // UTXO
  feeRate?: number;           // UTXO sat/vByte override
}
```

Fee estimation strategy per chain family:

| Chain family | Strategy |
|---|---|
| EVM | `eth_estimateGas` × EIP-1559 fee (base + 1.5 Gwei tip), falls back to legacy `eth_gasPrice` |
| EVM (zkSync / chains without `from`) | Falls back to 21,000 gas if estimation fails |
| Solana | Base fee (5,000 lamports) — priority fee requires a serialised message |
| UTXO | Esplora fee-rate endpoint × estimated P2WPKH virtual size (~141 vBytes) |
| Stellar | `last_ledger_base_fee` from `/fee_stats` |
| Tron | 1,000,000 SUN (~1 TRX) static estimate |
| XRP | 12 drops (minimum fee) |
| Cardano | 170,000 lovelace conservative static estimate |
| Cosmos | 2,500 uatom static estimate |
| Algorand | `min-fee` from `/v2/transactions/params` |
| NEAR | `gas_price` × 21 × 10¹² gas units |
| Sui | `suix_getReferenceGasPrice` × 1,000 gas budget |
| Aptos | `/estimate_gas_price` × 200 gas units |
| Polkadot | 15,000,000 Planck static estimate |
| Tezos | 1,500 mutez static estimate |
| Hedera | 100,000 tinybars static estimate |
| MultiversX | 50,000 denomination static estimate |

### `broadcastTransaction(rawTx)`

```typescript
broadcastTransaction(rawTx: string): Promise<string>
```

Submits a signed, serialised transaction and returns the transaction hash/ID.  
Broadcasts are **not** retried — idempotency is the caller's responsibility.

| Chain family | Expected `rawTx` format |
|---|---|
| EVM | Hex-encoded RLP (e.g. `0x02f87...`) |
| Solana | Base64-encoded signed transaction |
| UTXO (Esplora) | Hex-encoded raw transaction |
| Stellar | Base64-encoded XDR envelope |
| Tron | Hex-encoded signed protobuf |
| NEAR | Base64-encoded signed transaction |
| Algorand | Hex-encoded msgpack bytes |
| Tezos | Hex-encoded forged operation bytes |

### `getTokenBalance(walletAddress, token)`

```typescript
getTokenBalance(walletAddress: string, token: TokenInfo): Promise<string>
```

Returns the token balance as a raw integer string (smallest token unit, no decimals applied).

```typescript
interface TokenInfo {
  address: string;   // chain-specific token identifier (see table below)
  issuer?: string;   // required for Stellar assets
  symbol?: string;   // informational only
  decimals?: number; // informational only
}
```

Token identifier format by chain:

| Chain family | `token.address` format | Token standard |
|---|---|---|
| EVM | Contract address (`0x...`) | ERC-20 |
| Solana | Mint address (base58) | SPL |
| Tron | Contract address (`T...`) | TRC-20 |
| Stellar | Asset code (e.g. `"USDC"`) + `issuer` field | Stellar asset |
| XRP | Currency code (e.g. `"USD"`) + `issuer` field | XRP trust-line |
| Cardano | `"policyId.hexName"` or policy only | Native asset |
| Cosmos | IBC denom (e.g. `"ibc/D189..."`) or native denom | IBC / native |
| Algorand | ASA ID as string (e.g. `"31566704"`) | ASA |
| NEAR | Contract account ID (e.g. `"token.v2.ref-finance.near"`) | NEP-141 |
| Sui | Coin type (e.g. `"0x2::sui::SUI"`) | Coin |
| Aptos | Coin type (e.g. `"0x1::aptos_coin::AptosCoin"`) | CoinStore |
| Tezos | Contract address (`KT1...`) | FA1.2 / FA2 |
| Hedera | Token ID (e.g. `"0.0.456858"`) | HTS |
| MultiversX | Token identifier (e.g. `"USDC-c76f1f"`) | ESDT |
| UTXO / Doge / Polkadot | — | Not supported — throws `KnotixUnsupportedOperationError` |

---

## `KnotixManager` — Extended API

`KnotixManager` wraps a provider with failover, caching, and batch support.

### Constructor

```typescript
const manager = new KnotixManager(config: NetworkConfig);
```

### `getBalances(addresses)` — Batch Balance Fetch

```typescript
getBalances(addresses: string[]): Promise<Map<string, string>>
```

On **EVM chains**, sends all uncached addresses in a single JSON-RPC batch call.  
On other chain families, falls back to concurrent individual requests.

```typescript
const balances = await eth.getBalances([addr1, addr2, addr3]);
for (const [address, wei] of balances) {
  console.log(address, BigInt(wei) / 10n ** 18n, 'ETH');
}
```

### `connectWebSocket()` — Real-time Subscriptions (EVM only)

```typescript
const ws = eth.connectWebSocket(); // requires wsUrls in NetworkConfig
```

Requires a `wsUrls` entry in `NetworkConfig`. Automatically reconnects on disconnect.

```typescript
// Subscribe to new blocks
const blockSub = await ws.subscribeToNewBlocks((block: BlockInfo) => {
  console.log('New block', block.number, block.hash);
});

// Subscribe to all logs emitted by an address
const logSub = await ws.subscribeToAddress('0xContractAddress', log => {
  console.log('Log', log);
});

// Unsubscribe
await ws.unsubscribe(blockSub);
await ws.unsubscribe(logSub);

// Tear down connection
eth.disconnectWebSocket();
```

```typescript
interface BlockInfo {
  number: number;
  hash: string;
  timestamp: number;
  parentHash?: string;
}
```

### `getNodeHealth()`

```typescript
const health: NodeHealth[] = manager.getNodeHealth();
// [{ url, failures, healthy, backoffRemainingMs }, ...]
```

Returns a snapshot of every configured node's health state.

### Cache Management

```typescript
manager.clearCache();    // flush entire cache
manager.pruneCache();    // evict only expired entries
manager.rotateNode();    // manually advance to the next node
```

---

## Error Types

All errors extend `KnotixError` which extends `Error`.

| Class | Retryable | When thrown |
|---|---|---|
| `KnotixNodeDownError` | Yes | Network timeout, connection refused, HTTP 5xx, unexpected RPC errors |
| `KnotixRateLimitError` | Yes (after cooldown) | HTTP 429 or RPC rate-limit code (`-32005`); includes optional `retryAfterMs` |
| `KnotixInvalidResponseError` | No | Malformed, missing, or unexpected RPC response; client-side RPC errors |
| `KnotixUnsupportedOperationError` | No | Operation not applicable to this chain family |
| `KnotixAllNodesFailedError` | No | All `maxRetries` attempts exhausted across all configured nodes |

```typescript
import {
  KnotixNodeDownError,
  KnotixRateLimitError,
  KnotixInvalidResponseError,
  KnotixAllNodesFailedError,
} from '@knotix-labs/rpc-connector';

try {
  const balance = await manager.getBalance(address);
} catch (err) {
  if (err instanceof KnotixRateLimitError) {
    const wait = err.retryAfterMs ?? 30_000;
    console.warn(`Rate limited on ${err.nodeUrl} — retry after ${wait}ms`);
  } else if (err instanceof KnotixAllNodesFailedError) {
    console.error(`All nodes failed after ${err.attempts} attempts`);
  } else if (err instanceof KnotixInvalidResponseError) {
    console.error('Non-retryable response error:', err.message);
  }
}
```

---

## Failover & Back-off

`KnotixManager` maintains an ordered ring of nodes from `rpcUrls`. When a node fails it is placed in back-off; the manager moves to the next node and retries until `maxRetries` is exhausted.

| Failure type | Back-off |
|---|---|
| Node unreachable / server error | `min(500ms × 2ⁿ, 60s)` — exponential, capped at 60 seconds |
| Rate limited (429 / `-32005`) | Fixed 30 seconds (overridden by `Retry-After` header when present) |

After any successful call the failure counter for that node resets to zero.

`KnotixInvalidResponseError` is **non-retryable** — it indicates a client error (wrong method, bad params) that a different node would also reject.

---

## Caching

Results are stored in a TTL cache keyed by operation + address/hash. The TTL is controlled by `cacheTime` (default 7,000 ms).

| Cache key | Cached | Not cached |
|---|---|---|
| `bal:<address>` | Always | — |
| `tok:<wallet>:<token>` | Always | — |
| `tx:<hash>` | Only when status is `'confirmed'` or `'failed'` | `'pending'` (changes over time) |
| `blk:latest` | Always | — |

Pending transactions are never cached because their status changes. Terminal states (`confirmed`, `failed`) are cached indefinitely within the TTL window.

---

## Chain-Specific Notes

### EVM (17 chains)

All EVM networks share `EvmProvider` — only the node URL and `chainId` differ.

- JSON-RPC 2.0 over HTTP POST
- `estimateFees` tries EIP-1559 (`baseFeePerGas + 1.5 Gwei tip`), falls back to `eth_gasPrice`
- `eth_estimateGas` failures (e.g. zkSync Era requires a funded `from`) fall back to 21,000 gas
- WebSocket via `eth_subscribe` — `newHeads` and `logs` methods
- Batch calls: `getTokenBalances(wallet, tokens[])` resolves all ERC-20 balances in one HTTP request
- `eth_getTransactionReceipt` → `null` triggers a second call to `eth_getTransactionByHash` to distinguish `pending` vs `not_found`

### Solana

- Solana JSON-RPC (same transport as EVM, different method set)
- `getBalance` returns lamports
- `getTransactionStatus` uses `getSignatureStatuses` with `searchTransactionHistory: true`
- `getLatestBlock` returns the current confirmed slot
- Token balances via `getTokenAccountsByOwner` — returns the raw amount from the first matching token account

### Bitcoin / Litecoin (UTXO / Esplora)

- REST API, not JSON-RPC
- `getBalance` returns confirmed on-chain balance only (mempool outputs excluded)
- `estimateFees` fetches sat/vByte rate from `/fee-estimates` and multiplies by ~141 vBytes (P2WPKH)
- `broadcastTransaction` expects a hex-encoded raw transaction posted to `/tx`

### Dogecoin

- BlockCypher REST API (`https://api.blockcypher.com/v1/doge/main`)
- `getTokenBalance` throws `KnotixUnsupportedOperationError` (no token standard)
- Balance returned in satoshis (1 DOGE = 10⁸ satoshis)

### Stellar (Horizon)

- Horizon REST API
- `getBalance` returns native XLM balance converted to stroops (×10⁷)
- `getLatestBlock` returns the latest ledger sequence number
- `estimateFees` returns `last_ledger_base_fee` from `/fee_stats`
- `broadcastTransaction` expects a base64-encoded XDR envelope
- Token balances: provide `token.address` = asset code and `token.issuer` = issuing account

### Tron (TronGrid)

- TronGrid REST API
- Balance in SUN (1 TRX = 1,000,000 SUN)
- TRC-20 token balances via the `triggersmartcontract` endpoint with ABI-encoded `balanceOf`

### XRP Ledger

- XRPL JSON-RPC (different from Ethereum — params are an array containing a single object)
- Balance in drops (1 XRP = 1,000,000 drops)
- `account_not_found` → returns `'0'` for balance
- `txnNotFound` → returns `'not_found'` for transaction status
- Token balances via trust-lines (`account_lines`): `token.address` = currency code, `token.issuer` = issuer address

### Cardano (Koios)

- Koios REST API (POST for address queries, GET for chain tip)
- Balance in lovelace (1 ADA = 1,000,000 lovelace)
- `getLatestBlock` returns `block_no` from `/tip`
- Native asset balances via `/address_assets`; `token.address` format: `"policyId.hexEncodedAssetName"` or just `policyId`

### Cosmos Hub (LCD REST)

- Cosmos LCD REST API
- Balance in uatom (1 ATOM = 1,000,000 uatom)
- `getLatestBlock` from `/cosmos/base/tendermint/v1beta1/blocks/latest`
- IBC token balances via `/cosmos/bank/v1beta1/balances/{address}`; `token.address` = full IBC denom
- Default `nativeDenom` is `uatom`

### Algorand (Algonode)

- Algod REST API for balance, status, fees
- Indexer URL auto-derived by replacing `-api.` with `-idx.` in the node URL
- Balance in microAlgos (1 ALGO = 1,000,000 microAlgos)
- `getTransactionStatus` checks the pending-tx pool first, then falls back to the indexer
- ASA token balances from account assets array; `token.address` = ASA ID as string

### NEAR Protocol

- NEAR JSON-RPC
- Balance in yoctoNEAR (1 NEAR = 10²⁴ yoctoNEAR)
- **`getTransactionStatus` requires `"txHash:senderAccountId"` format** — NEAR RPC mandates the sender account for lookup
- The `tx` RPC method times out for unknown transactions instead of returning an error; this is caught and returns `'not_found'`
- NEP-141 token balances via `call_function` → `ft_balance_of`

### Sui

- Sui JSON-RPC
- Balance in MIST (1 SUI = 10⁹ MIST)
- `getLatestBlock` returns `sui_getLatestCheckpointSequenceNumber` (checkpoint, not block)
- Token balances via `suix_getBalance` with coin type parameter

### Aptos

- Aptos REST v1
- Balance in Octa (1 APT = 10⁸ Octa)
- Balance fetched from `0x1::coin::CoinStore<0x1::aptos_coin::AptosCoin>` resource
- Token balances via CoinStore resource for arbitrary coin types
- `getLatestBlock` returns `ledger_version` from the root endpoint

### Polkadot (Substrate)

- Substrate JSON-RPC (`state_getStorage`)
- Balance in Planck (1 DOT = 10¹⁰ Planck) — free balance only (excludes reserved/staked)
- Balance key: `twox128("System") + twox128("Account") + blake2_128_concat(pubkey)` — computed in pure TypeScript
- SS58 address decoding and BLAKE2b-128 implemented without dependencies
- **`getTransactionStatus` always returns `'not_found'`** — on-chain tx lookup requires an external indexer (Subscan, etc.)
- **`getTokenBalance` throws `KnotixUnsupportedOperationError`** — parachain tokens are not part of the Relay Chain

### Tezos (RPC + TzKT)

- Primary Tezos node RPC for balance, block height, fees, broadcast
- TzKT public indexer (`api.tzkt.io`) for transaction lookup and FA token balances
- Balance in mutez (1 XTZ = 1,000,000 mutez)
- Unfunded accounts return `'0'` (some nodes error on them)
- TzKT failures are silently handled — `getTransactionStatus` returns `'not_found'` if TzKT is unreachable

### Hedera (Mirror Node)

- Hedera Mirror Node REST API
- Balance in tinybars (1 HBAR = 10⁸ tinybars)
- Account IDs use `"0.0.NNNNN"` format
- Transaction hash format: `"0.0.PAYER-SECONDS-NANOS"` (consensus timestamp)
- HTS token balances via `/api/v1/accounts/{id}/tokens`

### MultiversX

- MultiversX API REST (`api.multiversx.com`)
- Balance in denomination (1 EGLD = 10¹⁸ denomination)
- `getLatestBlock` returns `nonce` from the most recent block
- ESDT token balances via `/accounts/{address}/tokens/{identifier}`

---

## Individual Provider Exports

Each provider can be used directly without `KnotixManager`:

```typescript
import {
  EvmProvider,
  SolanaProvider,
  UtxoProvider,
  StellarProvider,
  TronProvider,
  XrpProvider,
  DogeProvider,
  CardanoProvider,
  CosmosProvider,
  AlgorandProvider,
  NearProvider,
  SuiProvider,
  AptosProvider,
  PolkadotProvider,
  TezosProvider,
  HederaProvider,
  MultiversXProvider,
  EvmWebSocket,
} from '@knotix-labs/rpc-connector';

const evm = new EvmProvider('https://rpc.ankr.com/eth', 10_000);
const bal = await evm.getBalance('0x...');

// EVM batch (ERC-20 multi-token)
const ws = new EvmWebSocket('wss://mainnet.gateway.tenderly.co');
```

---

## Architecture Overview

```
NetworkConfig (rpcUrls, chainFamily, cacheTime, maxRetries, ...)
      │
      ▼
KnotixManager
  ├── TTLCache           — bal / tok / tx / blk entries with TTL
  ├── Node ring          — failover + exponential back-off per URL
  └── EvmWebSocket       — optional, created by connectWebSocket()
      │
      ▼
ProviderFactory.create(url, config)
      │
      ├── EvmProvider        — eth_* JSON-RPC + batch + EIP-1559
      ├── SolanaProvider     — Solana JSON-RPC
      ├── UtxoProvider       — Esplora REST (BTC, LTC)
      ├── DogeProvider       — BlockCypher REST
      ├── StellarProvider    — Horizon REST
      ├── TronProvider       — TronGrid REST
      ├── XrpProvider        — XRPL JSON-RPC
      ├── CardanoProvider    — Koios REST
      ├── CosmosProvider     — Cosmos LCD REST
      ├── AlgorandProvider   — Algod REST + auto-derived Indexer
      ├── NearProvider       — NEAR JSON-RPC
      ├── SuiProvider        — Sui JSON-RPC
      ├── AptosProvider      — Aptos REST v1
      ├── PolkadotProvider   — Substrate JSON-RPC (BLAKE2b-128 in pure TS)
      ├── TezosProvider      — Tezos RPC + TzKT indexer
      ├── HederaProvider     — Hedera Mirror Node REST
      └── MultiversXProvider — MultiversX REST
```

---

## Building

```bash
npm run build      # tsc → dist/
npm run dev        # tsc --watch
npm run typecheck  # type-check only, no emit
```

---

## Running Smoke Tests

The `tests/` directory contains a live integration test suite that calls real public nodes.

```bash
# Run all 34-chain smoke tests (~167 assertions)
npx tsx tests/smoke.ts

# Run a specific chain
npx tsx tests/smoke.ts ethereum
npx tsx tests/smoke.ts solana
npx tsx tests/smoke.ts near

# Run only token balance tests
npx tsx tests/smoke.ts tokens

# Run resilience tests (failover, rate-limit, cache)
npx tsx tests/smoke.ts resilience
```

No API keys are required — all nodes used are free public endpoints.

---

## License

MIT © Knotix Labs
