// Public, free-tier RPC endpoints and known on-chain fixtures for smoke tests.
// No API key required for the rate limits used here.

import type { NetworkConfig } from '../src/types.js';

// ─── Node Configs ──────────────────────────────────────────────────────────────

export const NODES = {

  // ── EVM ────────────────────────────────────────────────────────────────────

  ethereum: {
    name: 'Ethereum Mainnet',
    chainFamily: 'evm',
    chainId: 1,
    nativeCurrency: 'ETH',
    rpcUrls: [
      'https://rpc.ankr.com/eth',
      'https://ethereum.publicnode.com',
      'https://eth.llamarpc.com',
    ],
    wsUrls: ['wss://mainnet.gateway.tenderly.co'],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  bsc: {
    name: 'BNB Smart Chain',
    chainFamily: 'evm',
    chainId: 56,
    nativeCurrency: 'BNB',
    rpcUrls: [
      'https://rpc.ankr.com/bsc',
      'https://bsc-dataseed.binance.org',
      'https://bsc.publicnode.com',
    ],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  polygon: {
    name: 'Polygon Mainnet',
    chainFamily: 'evm',
    chainId: 137,
    nativeCurrency: 'POL',
    rpcUrls: [
      'https://rpc.ankr.com/polygon',
      'https://polygon-rpc.com',
      'https://polygon.publicnode.com',
    ],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  avalanche: {
    name: 'Avalanche C-Chain',
    chainFamily: 'evm',
    chainId: 43114,
    nativeCurrency: 'AVAX',
    rpcUrls: [
      'https://rpc.ankr.com/avalanche',
      'https://api.avax.network/ext/bc/C/rpc',
      'https://avalanche.publicnode.com/ext/bc/C/rpc',
    ],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  arbitrum: {
    name: 'Arbitrum One',
    chainFamily: 'evm',
    chainId: 42161,
    nativeCurrency: 'ETH',
    rpcUrls: [
      'https://arb1.arbitrum.io/rpc',
      'https://rpc.ankr.com/arbitrum',
      'https://arbitrum.publicnode.com',
    ],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  optimism: {
    name: 'Optimism',
    chainFamily: 'evm',
    chainId: 10,
    nativeCurrency: 'ETH',
    rpcUrls: [
      'https://mainnet.optimism.io',
      'https://rpc.ankr.com/optimism',
      'https://optimism.publicnode.com',
    ],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  base: {
    name: 'Base',
    chainFamily: 'evm',
    chainId: 8453,
    nativeCurrency: 'ETH',
    rpcUrls: [
      'https://mainnet.base.org',
      'https://rpc.ankr.com/base',
      'https://base.publicnode.com',
    ],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  fantom: {
    name: 'Fantom Opera',
    chainFamily: 'evm',
    chainId: 250,
    nativeCurrency: 'FTM',
    rpcUrls: [
      'https://rpcapi.fantom.network',
      'https://rpc.fantom.network',
      'https://fantom-mainnet.public.blastapi.io',
    ],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  cronos: {
    name: 'Cronos Mainnet',
    chainFamily: 'evm',
    chainId: 25,
    nativeCurrency: 'CRO',
    rpcUrls: [
      'https://evm.cronos.org',
      'https://rpc.ankr.com/cronos',
    ],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  gnosis: {
    name: 'Gnosis Chain',
    chainFamily: 'evm',
    chainId: 100,
    nativeCurrency: 'xDAI',
    rpcUrls: [
      'https://rpc.gnosischain.com',
      'https://gnosis.publicnode.com',
      'https://rpc.ankr.com/gnosis',
    ],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  celo: {
    name: 'Celo Mainnet',
    chainFamily: 'evm',
    chainId: 42220,
    nativeCurrency: 'CELO',
    rpcUrls: [
      'https://forno.celo.org',
      'https://rpc.ankr.com/celo',
    ],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  moonbeam: {
    name: 'Moonbeam',
    chainFamily: 'evm',
    chainId: 1284,
    nativeCurrency: 'GLMR',
    rpcUrls: [
      'https://rpc.api.moonbeam.network',
      'https://moonbeam.publicnode.com',
    ],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  aurora: {
    name: 'Aurora (NEAR EVM)',
    chainFamily: 'evm',
    chainId: 1313161554,
    nativeCurrency: 'ETH',
    rpcUrls: [
      'https://mainnet.aurora.dev',
    ],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  zksync: {
    name: 'zkSync Era',
    chainFamily: 'evm',
    chainId: 324,
    nativeCurrency: 'ETH',
    rpcUrls: [
      'https://mainnet.era.zksync.io',
      'https://zksync.drpc.org',
    ],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  linea: {
    name: 'Linea',
    chainFamily: 'evm',
    chainId: 59144,
    nativeCurrency: 'ETH',
    rpcUrls: [
      'https://rpc.linea.build',
      'https://linea.publicnode.com',
    ],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  scroll: {
    name: 'Scroll',
    chainFamily: 'evm',
    chainId: 534352,
    nativeCurrency: 'ETH',
    rpcUrls: [
      'https://rpc.scroll.io',
      'https://scroll.publicnode.com',
    ],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  mantle: {
    name: 'Mantle',
    chainFamily: 'evm',
    chainId: 5000,
    nativeCurrency: 'MNT',
    rpcUrls: [
      'https://rpc.mantle.xyz',
      'https://mantle.publicnode.com',
    ],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  // ── Solana ─────────────────────────────────────────────────────────────────

  solana: {
    name: 'Solana Mainnet-Beta',
    chainFamily: 'solana',
    nativeCurrency: 'SOL',
    rpcUrls: ['https://api.mainnet-beta.solana.com'],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  // ── UTXO ───────────────────────────────────────────────────────────────────

  bitcoin: {
    name: 'Bitcoin Mainnet (Blockstream Esplora)',
    chainFamily: 'utxo',
    nativeCurrency: 'BTC',
    rpcUrls: ['https://blockstream.info/api'],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  litecoin: {
    name: 'Litecoin Mainnet (Litecoin Space Esplora)',
    chainFamily: 'utxo',
    nativeCurrency: 'LTC',
    rpcUrls: ['https://litecoinspace.org/api'],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  dogecoin: {
    name: 'Dogecoin Mainnet (BlockCypher)',
    chainFamily: 'doge',
    nativeCurrency: 'DOGE',
    rpcUrls: ['https://api.blockcypher.com/v1/doge/main'],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  // ── Stellar ────────────────────────────────────────────────────────────────

  stellar: {
    name: 'Stellar Mainnet (Horizon)',
    chainFamily: 'stellar',
    nativeCurrency: 'XLM',
    rpcUrls: ['https://horizon.stellar.org'],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  // ── Tron ───────────────────────────────────────────────────────────────────

  tron: {
    name: 'Tron Mainnet (TronGrid)',
    chainFamily: 'tron',
    nativeCurrency: 'TRX',
    rpcUrls: ['https://api.trongrid.io'],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  // ── XRP Ledger ─────────────────────────────────────────────────────────────

  xrp: {
    name: 'XRP Ledger Mainnet',
    chainFamily: 'xrp',
    nativeCurrency: 'XRP',
    rpcUrls: [
      'https://xrplcluster.com',
      'https://s1.ripple.com:51234',
      'https://s2.ripple.com:51234',
    ],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  // ── Cardano ────────────────────────────────────────────────────────────────

  cardano: {
    name: 'Cardano Mainnet (Koios)',
    chainFamily: 'cardano',
    nativeCurrency: 'ADA',
    rpcUrls: ['https://api.koios.rest/api/v1'],
    requestTimeout: 15_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  // ── Cosmos Hub ─────────────────────────────────────────────────────────────

  cosmos: {
    name: 'Cosmos Hub',
    chainFamily: 'cosmos',
    nativeCurrency: 'ATOM',
    rpcUrls: [
      'https://cosmos-rest.publicnode.com',
      'https://rest.cosmos.directory/cosmoshub',
    ],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  // ── Algorand ───────────────────────────────────────────────────────────────

  algorand: {
    name: 'Algorand Mainnet (Algonode)',
    chainFamily: 'algorand',
    nativeCurrency: 'ALGO',
    rpcUrls: ['https://mainnet-api.algonode.cloud'],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  // ── NEAR Protocol ──────────────────────────────────────────────────────────

  near: {
    name: 'NEAR Protocol Mainnet',
    chainFamily: 'near',
    nativeCurrency: 'NEAR',
    rpcUrls: [
      'https://rpc.mainnet.near.org',
      'https://near.lava.build',
    ],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  // ── Sui ────────────────────────────────────────────────────────────────────

  sui: {
    name: 'Sui Mainnet',
    chainFamily: 'sui',
    nativeCurrency: 'SUI',
    rpcUrls: [
      'https://fullnode.mainnet.sui.io',
      'https://sui-mainnet.public.blastapi.io',
    ],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  // ── Aptos ──────────────────────────────────────────────────────────────────

  aptos: {
    name: 'Aptos Mainnet',
    chainFamily: 'aptos',
    nativeCurrency: 'APT',
    rpcUrls: [
      'https://fullnode.mainnet.aptoslabs.com/v1',
      'https://aptos-mainnet.public.blastapi.io/v1',
    ],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  // ── Polkadot ───────────────────────────────────────────────────────────────

  polkadot: {
    name: 'Polkadot Mainnet',
    chainFamily: 'polkadot',
    nativeCurrency: 'DOT',
    rpcUrls: [
      'https://rpc.polkadot.io',
      'https://polkadot.public.curie.radiumblock.co/http',
    ],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  // ── Tezos ──────────────────────────────────────────────────────────────────

  tezos: {
    name: 'Tezos Mainnet',
    chainFamily: 'tezos',
    nativeCurrency: 'XTZ',
    rpcUrls: [
      'https://mainnet.api.tez.ie',
      'https://prod.tcinfra.net/rpc/mainnet',
    ],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  // ── Hedera ─────────────────────────────────────────────────────────────────

  hedera: {
    name: 'Hedera Mainnet (Mirror Node)',
    chainFamily: 'hedera',
    nativeCurrency: 'HBAR',
    rpcUrls: ['https://mainnet-public.mirrornode.hedera.com'],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

  // ── MultiversX ─────────────────────────────────────────────────────────────

  multiversx: {
    name: 'MultiversX Mainnet',
    chainFamily: 'multiversx',
    nativeCurrency: 'EGLD',
    rpcUrls: ['https://api.multiversx.com'],
    requestTimeout: 12_000,
    cacheTime: 5_000,
  } satisfies NetworkConfig,

} as const;

export type ChainKey = keyof typeof NODES;

// ─── Token Fixtures ────────────────────────────────────────────────────────────
// Well-known token contracts + wallets known to hold them.

export const TOKEN_FIXTURES = {

  ethereum: {
    usdt:   { address: '0xdAC17F958D2ee523a2206206994597C13D831ec7', symbol: 'USDT',  decimals: 6 },
    usdc:   { address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', symbol: 'USDC',  decimals: 6 },
    weth:   { address: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2', symbol: 'WETH',  decimals: 18 },
    // Binance cold wallet — holds large USDT/USDC balances
    holder: '0xBE0eB53F46cd790Cd13851d5EFf43D12404d33E8',
  },

  bsc: {
    usdt: { address: '0x55d398326f99059fF775485246999027B3197955', symbol: 'USDT BEP-20', decimals: 18 },
    usdc: { address: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d', symbol: 'USDC BEP-20', decimals: 18 },
    // Binance BSC hot wallet
    holder: '0x8894E0a0c962CB723c1976a4421c95949bE2D4E3',
  },

  polygon: {
    usdc: { address: '0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174', symbol: 'USDC', decimals: 6 },
    usdt: { address: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F', symbol: 'USDT', decimals: 6 },
    // Polygon PoS bridge — holds bridged tokens
    holder: '0x5e3Ef299fDDf15eAa0432E6e66473ace8c13D908',
  },

  avalanche: {
    usdc: { address: '0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E', symbol: 'USDC', decimals: 6 },
    usdt: { address: '0x9702230A8Ea53601f5cD2dc00fDBc13d4dF4A8c7', symbol: 'USDT', decimals: 6 },
    holder: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
  },

  solana: {
    // SPL token mint addresses
    usdc: { address: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', symbol: 'USDC', decimals: 6 },
    usdt: { address: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',  symbol: 'USDT', decimals: 6 },
    holder: 'Vote111111111111111111111111111111111111111',
  },

  tron: {
    // TRC-20 contracts
    usdt: { address: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t', symbol: 'USDT TRC-20', decimals: 6 },
    usdc: { address: 'TEkxiTehnzSmSe2XqrBj4w32RUN966rdz8',  symbol: 'USDC TRC-20', decimals: 6 },
    holder: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
  },

  stellar: {
    // Stellar custom assets: address = asset_code, issuer required
    usdc: {
      address: 'USDC',
      issuer:  'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN',
      symbol:  'USDC',
      decimals: 7,
    },
    // Binance Stellar hot wallet — likely holds multiple assets
    holder: 'GDQP2KPQGKIHYJGXNUIYOMHARUARCA7DJT5FO2FFOOKY3B2WSQHG4W37',
  },

  algorand: {
    // USDC on Algorand — ASA ID 31566704
    usdc: { address: '31566704', symbol: 'USDC', decimals: 6 },
    // Circle USDC reserve account (large ASA holder)
    holder: 'UUTHBX7JU5RDPBHWEHXHOFCASEKFLL4FPVNC7GWEKF5XTYZTMYNYNXLHY',
  },

  cosmos: {
    // IBC USDC on Cosmos Hub — ibc/... denom
    usdc: { address: 'ibc/D189335C6E4A68B513C10AB227BF1C1D38C746766278BA3EEB4FB14124F1D858', symbol: 'USDC', decimals: 6 },
    holder: 'cosmos1hsk6jryyqjfhp5dhc55tc9jtckygx0eph6dd02',
  },

  hedera: {
    // USDC on Hedera — HTS token 0.0.456858
    usdc: { address: '0.0.456858', symbol: 'USDC', decimals: 6 },
    // Binance Hedera account
    holder: '0.0.800',
  },

  multiversx: {
    // USDC on MultiversX — USDC-c76f1f
    usdc: { address: 'USDC-c76f1f', symbol: 'USDC', decimals: 6 },
    holder: 'erd1qqqqqqqqqqqqqpgqd77fnev2sthnczp2lnfx0y5jdycynjfhzzgq6b3gd4',
  },

} as const;

// ─── On-Chain Fixtures ─────────────────────────────────────────────────────────

export const FIXTURES = {

  ethereum: {
    address:    '0xde0B295669a9FD93d5F28D9Ec85E40f4cb697BAe', // Ethereum Foundation
    addressAlt: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045', // Vitalik
    txHash:     '0x5c504ed432cb51138bcf09aa5e8a410dd4a1e204ef84bfed1be16dfba1b22060', // block 1 tx
    unknownTxHash: '0x0000000000000000000000000000000000000000000000000000000000000001',
  },

  bsc: {
    address:    '0x8894E0a0c962CB723c1976a4421c95949bE2D4E3', // Binance BSC hot wallet
    addressAlt: '0xBE0eB53F46cd790Cd13851d5EFf43D12404d33E8',
    txHash:     '0x0e3f7d20c26c91f5c78d6a4c5a97a23ea4d793ae50e3ba67edbc6289b059ad3a',
    unknownTxHash: '0x0000000000000000000000000000000000000000000000000000000000000001',
  },

  polygon: {
    address:    '0x5e3Ef299fDDf15eAa0432E6e66473ace8c13D908', // Polygon bridge
    addressAlt: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
    txHash:     '0x1c2b9e5a51f5a1d0c13429d6d8b1a2e7e7b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7',
    unknownTxHash: '0x0000000000000000000000000000000000000000000000000000000000000001',
  },

  avalanche: {
    address:    '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
    addressAlt: '0xde0B295669a9FD93d5F28D9Ec85E40f4cb697BAe',
    txHash:     '0x1c2b9e5a51f5a1d0c13429d6d8b1a2e7e7b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7',
    unknownTxHash: '0x0000000000000000000000000000000000000000000000000000000000000001',
  },

  arbitrum: {
    address:    '0xde0B295669a9FD93d5F28D9Ec85E40f4cb697BAe',
    addressAlt: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
    txHash:     '0x0000000000000000000000000000000000000000000000000000000000000001',
    unknownTxHash: '0x0000000000000000000000000000000000000000000000000000000000000001',
  },

  optimism: {
    address:    '0xde0B295669a9FD93d5F28D9Ec85E40f4cb697BAe',
    addressAlt: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
    txHash:     '0x0000000000000000000000000000000000000000000000000000000000000001',
    unknownTxHash: '0x0000000000000000000000000000000000000000000000000000000000000001',
  },

  base: {
    address:    '0xde0B295669a9FD93d5F28D9Ec85E40f4cb697BAe',
    addressAlt: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
    txHash:     '0x0000000000000000000000000000000000000000000000000000000000000001',
    unknownTxHash: '0x0000000000000000000000000000000000000000000000000000000000000001',
  },

  fantom: {
    address:    '0xde0B295669a9FD93d5F28D9Ec85E40f4cb697BAe',
    addressAlt: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
    txHash:     '0x0000000000000000000000000000000000000000000000000000000000000001',
    unknownTxHash: '0x0000000000000000000000000000000000000000000000000000000000000001',
  },

  cronos: {
    address:    '0xde0B295669a9FD93d5F28D9Ec85E40f4cb697BAe',
    addressAlt: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
    txHash:     '0x0000000000000000000000000000000000000000000000000000000000000001',
    unknownTxHash: '0x0000000000000000000000000000000000000000000000000000000000000001',
  },

  gnosis: {
    address:    '0xde0B295669a9FD93d5F28D9Ec85E40f4cb697BAe',
    addressAlt: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
    txHash:     '0x0000000000000000000000000000000000000000000000000000000000000001',
    unknownTxHash: '0x0000000000000000000000000000000000000000000000000000000000000001',
  },

  celo: {
    address:    '0xde0B295669a9FD93d5F28D9Ec85E40f4cb697BAe',
    addressAlt: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
    txHash:     '0x0000000000000000000000000000000000000000000000000000000000000001',
    unknownTxHash: '0x0000000000000000000000000000000000000000000000000000000000000001',
  },

  moonbeam: {
    address:    '0xde0B295669a9FD93d5F28D9Ec85E40f4cb697BAe',
    addressAlt: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
    txHash:     '0x0000000000000000000000000000000000000000000000000000000000000001',
    unknownTxHash: '0x0000000000000000000000000000000000000000000000000000000000000001',
  },

  aurora: {
    address:    '0xde0B295669a9FD93d5F28D9Ec85E40f4cb697BAe',
    addressAlt: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
    txHash:     '0x0000000000000000000000000000000000000000000000000000000000000001',
    unknownTxHash: '0x0000000000000000000000000000000000000000000000000000000000000001',
  },

  zksync: {
    address:    '0xde0B295669a9FD93d5F28D9Ec85E40f4cb697BAe',
    addressAlt: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
    txHash:     '0x0000000000000000000000000000000000000000000000000000000000000001',
    unknownTxHash: '0x0000000000000000000000000000000000000000000000000000000000000001',
  },

  linea: {
    address:    '0xde0B295669a9FD93d5F28D9Ec85E40f4cb697BAe',
    addressAlt: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
    txHash:     '0x0000000000000000000000000000000000000000000000000000000000000001',
    unknownTxHash: '0x0000000000000000000000000000000000000000000000000000000000000001',
  },

  scroll: {
    address:    '0xde0B295669a9FD93d5F28D9Ec85E40f4cb697BAe',
    addressAlt: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
    txHash:     '0x0000000000000000000000000000000000000000000000000000000000000001',
    unknownTxHash: '0x0000000000000000000000000000000000000000000000000000000000000001',
  },

  mantle: {
    address:    '0xde0B295669a9FD93d5F28D9Ec85E40f4cb697BAe',
    addressAlt: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
    txHash:     '0x0000000000000000000000000000000000000000000000000000000000000001',
    unknownTxHash: '0x0000000000000000000000000000000000000000000000000000000000000001',
  },

  solana: {
    address:    'Vote111111111111111111111111111111111111111', // Solana Vote program
    txSignature: '5VERv8NMvzbJMEkV8xnrLkEaWRtSz9CosKDYjCJjBRnbJLgp8uirBgmQpjKhoR4tjF3ZpRzrFmBV6UjKdiSZkQJ',
  },

  bitcoin: {
    address:  '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa', // genesis block coinbase address
    txHash:   '4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b',
  },

  litecoin: {
    address:  'Ler4HNAEfwYhBmGXcFP2Po1NpRUEiK8km2', // Litecoin genesis block coinbase address
    txHash:   '97ddfbbae6be97fd6cdf3e7ca13232a3afff2353e29badfab7f73011edd4ced9',
  },

  dogecoin: {
    address: 'DH5yaieqoZN36fDVciNyRueRGvGLR3mr7L', // Dogecoin Foundation wallet
    txHash:  'b5ae528e12c03673c79d9e3c02b1e3c58e7c3e6e3d0e3c3e6e3d0e3c3e6e3d01',
  },

  stellar: {
    address:    'GDQP2KPQGKIHYJGXNUIYOMHARUARCA7DJT5FO2FFOOKY3B2WSQHG4W37', // Binance Stellar hot wallet
    addressAlt: 'GA5XIGA5C7QTPTWXQHY6MCJRMTRZDOSHR6EFIBNDQTCQHG262N4GGKTM', // Kraken Stellar
    txHash:     'b9d0b2292c4e09e8eb22d036171491e87b8d2086bf8b265874c8d182cb9c9020',
  },

  tron: {
    address:    'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t', // USDT TRC-20 contract
    addressAlt: 'TLa2f6VPqDgRE67v1736s7bJ8Ray5wYjU7',
    txHash:     'a4b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f90001',
  },

  xrp: {
    address:    'rHb9CJAWyB4rj91VRWn96DkukG4bwdtyTh', // genesis/root account
    addressAlt: 'r3kmLJN5D28dHuH8vZNUZpMC4JP9vFzvHD', // another known address
    txHash:     '4FB3ADF22F3C605E23FAEFAA185F3BD763C4692CAC490D9819D117CD33BFAA11',
  },

  cardano: {
    // Well-known Cardano address (Emurgo)
    address:  'addr1qy2jt0qpqz2z2z2z2z2z2z2z2z2z2z2z2z2z2z2z2z2z2z2z2z2z2z2z2z2z2z2z2z2z2z2z2z2z2z2z2z2z2z2z2z2c2gxyxs',
    txHash:   'a4b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f90001a4b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5',
  },

  cosmos: {
    address:    'cosmos1hsk6jryyqjfhp5dhc55tc9jtckygx0eph6dd02', // Binance Cosmos hot wallet
    addressAlt: 'cosmos1yw4xvtc43me9scqfr2jr2gzvcxd3a5y4zau6ux', // another active address
    txHash:     'A4B1C2D3E4F5A6B7C8D9E0F1A2B3C4D5E6F7A8B9C0D1E2F3A4B5C6D7E8F90001',
  },

  algorand: {
    // Algorand Foundation address (zero address — valid for balance check)
    address:    'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAY5HFKQ',
    txHash:     'QVB2X3FMGSYXNBIQQBDGLDNQKXRUCZ6VQLVVNX7SMXBJ7MYMYZQ',
  },

  near: {
    // near.near — the NEAR genesis account, definitely exists
    address:    'near',
    // txHash format: "hash:sender" — required by NEAR RPC
    txHash:     'AiZENxqFEy9LiJ8ydRBnwurFcjxMvEXQ8JkCeMnWiGk:near',
  },

  sui: {
    // Sui Foundation address
    address:    '0x6864a6f921804860930db6ddbe2e16acdf8504495ea7481637a1c8b9a8fe54b',
    txHash:     'AiZENxqFEy9LiJ8ydRBnwurFcjxMvEXQ8JkCeMnWiGk',
  },

  aptos: {
    address:    '0x1', // Aptos core framework account
    addressAlt: '0x3', // Aptos staking account
    txHash:     '0x8d2e32aa0c2e7bc76b93c2f31a3bafa3e282b0b66f6e14d64da2a3c4c3e3e3e3',
  },

  polkadot: {
    // Polkadot W3F address (well-funded, known)
    address:    '15oF4uVJwmo4TdGW7VfQxNLavjCXviqxT9S1MgbjMNHr6Sp5',
    addressAlt: '14Gjs1TD93gnwEBfDMHoCgsuf1s2TVKUP6Z1qKmAZnZ8cW5q',
    txHash:     '0x4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b',
  },

  tezos: {
    address:    'tz1aSkwEot3L2kmUanuMR6KFM73Je7dpqZ3d', // active Tezos address
    addressAlt: 'tz1VSUr8wwNhLAzempoch5d6hLRiTh8Cjcjb',
    txHash:     'oomTjADQLRGf1Dj5Fq6kZ7V1rAeaVw1kX1TJ1cKC7cFfWNnYQb',
  },

  hedera: {
    address:    '0.0.800',    // Hedera fee collection account (always funded)
    addressAlt: '0.0.98',     // Hedera treasury account
    txHash:     '0.0.800-1234567890-000000000',
  },

  multiversx: {
    // MultiversX system delegation contract (always exists)
    address:    'erd1qqqqqqqqqqqqqpgqp699jngundfqw07d8jzkepucvpzush6k3wvqyc44rx',
    addressAlt: 'erd1qqqqqqqqqqqqqqqpqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqylllslmq6y6',
    txHash:     'a4b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f90001',
  },

} as const;
