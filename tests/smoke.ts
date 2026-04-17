/**
 * Automated smoke tests against live public mainnet nodes.
 * All tests are read-only (no transactions broadcast).
 *
 * Run:  npx tsx tests/smoke.ts
 *   or: npx tsx tests/cli.ts smoke
 */

import { KnotixManager } from '../src/index.js';
import {
  KnotixNodeDownError,
  KnotixAllNodesFailedError,
  KnotixUnsupportedOperationError,
} from '../src/errors.js';
import { EvmProvider } from '../src/providers/evm.js';
import { NODES, FIXTURES, TOKEN_FIXTURES } from './nodes.js';
import {
  header,
  section,
  ok,
  fail,
  info,
  assert,
  assertNonEmpty,
  assertPositiveInt,
  assertOneOf,
  TestSuite,
} from './utils.js';

// ─── Generic EVM Chain Test ────────────────────────────────────────────────────

interface EvmFixture {
  address: string;
  addressAlt: string;
  txHash: string;
  unknownTxHash: string;
}

async function testEvmChain(
  suite: TestSuite,
  label: string,
  manager: KnotixManager,
  fx: EvmFixture,
  opts: { testBatch?: boolean; testEstimate?: boolean } = {},
): Promise<void> {
  section(label);

  await suite.run(`[${label}] getLatestBlock`, async () => {
    const block = await manager.getLatestBlock();
    assertPositiveInt(block, 'block');
    ok('getLatestBlock', block);
  });

  await suite.run(`[${label}] getBalance`, async () => {
    const balance = await manager.getBalance(fx.address);
    assertNonEmpty(balance, 'balance');
    assert(/^\d+$/.test(balance), `Must be decimal integer (got '${balance}')`);
    ok('getBalance', `${balance} wei`);
  });

  if (opts.testBatch ?? false) {
    await suite.run(`[${label}] getBalances batch`, async () => {
      const map = await manager.getBalances([fx.address, fx.addressAlt]);
      assert(map.size === 2, `Expected 2 entries, got ${map.size}`);
      for (const [addr, bal] of map) assertNonEmpty(bal, `balance[${addr}]`);
      ok('getBalances', `${map.size} addresses in one batch`);
    });
  }

  await suite.run(`[${label}] getTransactionStatus (unknown → not_found)`, async () => {
    const status = await manager.getTransactionStatus(fx.unknownTxHash);
    assert(status === 'not_found', `Expected 'not_found', got '${status}'`);
    ok('getTransactionStatus unknown', status);
  });

  await suite.run(`[${label}] getTransactionStatus (known tx)`, async () => {
    const status = await manager.getTransactionStatus(fx.txHash);
    assertOneOf(status, ['confirmed', 'failed', 'pending', 'not_found'], 'status');
    ok('getTransactionStatus', status);
  });

  if (opts.testEstimate ?? true) {
    await suite.run(`[${label}] estimateFees`, async () => {
      // Use to-only (no from/value) so chains where fx.address has 0 balance still work
      const fee = await manager.estimateFees({ to: fx.addressAlt });
      assert(typeof fee === 'bigint' && fee > 0n, `fee must be positive bigint (got ${fee})`);
      ok('estimateFees', `${fee} wei`);
    });
  }
}

// ─── EVM Chains ────────────────────────────────────────────────────────────────

async function testEthereum(suite: TestSuite): Promise<void> {
  const manager = new KnotixManager(NODES.ethereum);
  await testEvmChain(suite, 'Ethereum Mainnet', manager, FIXTURES.ethereum, { testBatch: true });

  await suite.run('[Ethereum] cache hit < 5ms on second call', async () => {
    await manager.getLatestBlock();
    const start = performance.now();
    await manager.getLatestBlock();
    const ms = performance.now() - start;
    assert(ms < 5, `Cache hit must be < 5ms (got ${ms.toFixed(1)}ms)`);
    ok('cache hit', `${ms.toFixed(1)}ms`);
    manager.clearCache();
  });

  await suite.run('[Ethereum] getNodeHealth', async () => {
    const health = manager.getNodeHealth();
    const healthy = health.filter(n => n.healthy).length;
    assert(healthy > 0, 'At least one node must be healthy');
    ok('getNodeHealth', `${healthy}/${health.length} healthy`);
    for (const n of health) info(`  ${n.healthy ? '✓' : '✗'}  ${n.url}  (failures: ${n.failures})`);
  });
}

async function testBsc(suite: TestSuite): Promise<void> {
  await testEvmChain(suite, 'BNB Smart Chain', new KnotixManager(NODES.bsc), FIXTURES.bsc);
}

async function testPolygon(suite: TestSuite): Promise<void> {
  await testEvmChain(suite, 'Polygon', new KnotixManager(NODES.polygon), FIXTURES.polygon);
}

async function testAvalanche(suite: TestSuite): Promise<void> {
  await testEvmChain(suite, 'Avalanche C-Chain', new KnotixManager(NODES.avalanche), FIXTURES.avalanche);
}

async function testArbitrum(suite: TestSuite): Promise<void> {
  await testEvmChain(suite, 'Arbitrum One', new KnotixManager(NODES.arbitrum), FIXTURES.arbitrum);
}

async function testOptimism(suite: TestSuite): Promise<void> {
  await testEvmChain(suite, 'Optimism', new KnotixManager(NODES.optimism), FIXTURES.optimism);
}

async function testBase(suite: TestSuite): Promise<void> {
  await testEvmChain(suite, 'Base', new KnotixManager(NODES.base), FIXTURES.base);
}

async function testFantom(suite: TestSuite): Promise<void> {
  await testEvmChain(suite, 'Fantom Opera', new KnotixManager(NODES.fantom), FIXTURES.fantom);
}

async function testCronos(suite: TestSuite): Promise<void> {
  await testEvmChain(suite, 'Cronos', new KnotixManager(NODES.cronos), FIXTURES.cronos);
}

async function testGnosis(suite: TestSuite): Promise<void> {
  await testEvmChain(suite, 'Gnosis Chain', new KnotixManager(NODES.gnosis), FIXTURES.gnosis);
}

async function testCelo(suite: TestSuite): Promise<void> {
  await testEvmChain(suite, 'Celo', new KnotixManager(NODES.celo), FIXTURES.celo);
}

async function testMoonbeam(suite: TestSuite): Promise<void> {
  await testEvmChain(suite, 'Moonbeam', new KnotixManager(NODES.moonbeam), FIXTURES.moonbeam);
}

async function testAurora(suite: TestSuite): Promise<void> {
  await testEvmChain(suite, 'Aurora', new KnotixManager(NODES.aurora), FIXTURES.aurora);
}

async function testZkSync(suite: TestSuite): Promise<void> {
  await testEvmChain(suite, 'zkSync Era', new KnotixManager(NODES.zksync), FIXTURES.zksync);
}

async function testLinea(suite: TestSuite): Promise<void> {
  await testEvmChain(suite, 'Linea', new KnotixManager(NODES.linea), FIXTURES.linea);
}

async function testScroll(suite: TestSuite): Promise<void> {
  await testEvmChain(suite, 'Scroll', new KnotixManager(NODES.scroll), FIXTURES.scroll);
}

async function testMantle(suite: TestSuite): Promise<void> {
  await testEvmChain(suite, 'Mantle', new KnotixManager(NODES.mantle), FIXTURES.mantle);
}

// ─── Non-EVM Chains ────────────────────────────────────────────────────────────

async function testSolana(suite: TestSuite): Promise<void> {
  section('Solana Mainnet-Beta');
  const manager = new KnotixManager(NODES.solana);
  const fx = FIXTURES.solana;

  await suite.run('[Solana] getLatestBlock (slot)', async () => {
    const slot = await manager.getLatestBlock();
    assertPositiveInt(slot, 'slot');
    assert(slot > 200_000_000, `Slot should be > 200M (got ${slot})`);
    ok('getLatestBlock', slot);
  });

  await suite.run('[Solana] getBalance (lamports)', async () => {
    const balance = await manager.getBalance(fx.address);
    assert(/^\d+$/.test(balance), `Must be decimal (got '${balance}')`);
    ok('getBalance', `${balance} lamports`);
  });

  await suite.run('[Solana] getTransactionStatus', async () => {
    const status = await manager.getTransactionStatus(fx.txSignature);
    assertOneOf(status, ['confirmed', 'failed', 'pending', 'not_found'], 'status');
    ok('getTransactionStatus', status);
  });

  await suite.run('[Solana] estimateFees', async () => {
    const fee = await manager.estimateFees({});
    assert(fee >= 5_000n, `fee must be >= 5000 lamports (got ${fee})`);
    ok('estimateFees', `${fee} lamports`);
  });
}

async function testBitcoin(suite: TestSuite): Promise<void> {
  section('Bitcoin Mainnet');
  const manager = new KnotixManager(NODES.bitcoin);
  const fx = FIXTURES.bitcoin;

  await suite.run('[Bitcoin] getLatestBlock', async () => {
    const h = await manager.getLatestBlock();
    assertPositiveInt(h, 'height');
    assert(h > 800_000, `Block height should be > 800k (got ${h})`);
    ok('getLatestBlock', h);
  });

  await suite.run('[Bitcoin] getBalance (satoshis)', async () => {
    const bal = await manager.getBalance(fx.address);
    assert(/^\d+$/.test(bal), `Must be decimal (got '${bal}')`);
    ok('getBalance', `${bal} sat`);
  });

  await suite.run('[Bitcoin] getTransactionStatus', async () => {
    const status = await manager.getTransactionStatus(fx.txHash);
    assertOneOf(status, ['confirmed', 'failed', 'pending', 'not_found'], 'status');
    ok('getTransactionStatus', status);
  });

  await suite.run('[Bitcoin] estimateFees', async () => {
    const fee = await manager.estimateFees({ inputs: [{ txid: fx.txHash, vout: 0 }] });
    assert(fee > 0n, `fee must be positive (got ${fee})`);
    ok('estimateFees', `${fee} sat`);
  });
}

async function testLitecoin(suite: TestSuite): Promise<void> {
  section('Litecoin Mainnet');
  const manager = new KnotixManager(NODES.litecoin);
  const fx = FIXTURES.litecoin;

  await suite.run('[Litecoin] getLatestBlock', async () => {
    const h = await manager.getLatestBlock();
    assertPositiveInt(h, 'height');
    ok('getLatestBlock', h);
  });

  await suite.run('[Litecoin] getBalance (satoshis)', async () => {
    const bal = await manager.getBalance(fx.address);
    assert(/^\d+$/.test(bal), `Must be decimal (got '${bal}')`);
    ok('getBalance', `${bal} sat`);
  });

  await suite.run('[Litecoin] getTransactionStatus', async () => {
    const status = await manager.getTransactionStatus(fx.txHash);
    assertOneOf(status, ['confirmed', 'failed', 'pending', 'not_found'], 'status');
    ok('getTransactionStatus', status);
  });

  await suite.run('[Litecoin] estimateFees', async () => {
    const fee = await manager.estimateFees({});
    assert(fee > 0n, `fee must be positive (got ${fee})`);
    ok('estimateFees', `${fee} sat`);
  });
}

async function testDogecoin(suite: TestSuite): Promise<void> {
  section('Dogecoin Mainnet');
  const manager = new KnotixManager(NODES.dogecoin);
  const fx = FIXTURES.dogecoin;

  await suite.run('[Dogecoin] getLatestBlock', async () => {
    const h = await manager.getLatestBlock();
    assertPositiveInt(h, 'height');
    assert(h > 4_000_000, `Block height should be > 4M (got ${h})`);
    ok('getLatestBlock', h);
  });

  await suite.run('[Dogecoin] getBalance (satoshis)', async () => {
    const bal = await manager.getBalance(fx.address);
    assert(/^\d+$/.test(bal), `Must be decimal (got '${bal}')`);
    ok('getBalance', `${bal} sat`);
  });

  await suite.run('[Dogecoin] getTransactionStatus', async () => {
    const status = await manager.getTransactionStatus(fx.txHash);
    assertOneOf(status, ['confirmed', 'failed', 'pending', 'not_found'], 'status');
    ok('getTransactionStatus', status);
  });

  await suite.run('[Dogecoin] estimateFees', async () => {
    const fee = await manager.estimateFees({});
    assert(fee > 0n, `fee must be positive (got ${fee})`);
    ok('estimateFees', `${fee} sat`);
  });
}

async function testStellar(suite: TestSuite): Promise<void> {
  section('Stellar Mainnet (Horizon)');
  const manager = new KnotixManager(NODES.stellar);
  const fx = FIXTURES.stellar;

  await suite.run('[Stellar] getLatestBlock (ledger)', async () => {
    const seq = await manager.getLatestBlock();
    assertPositiveInt(seq, 'ledger');
    assert(seq > 40_000_000, `Ledger seq should be > 40M (got ${seq})`);
    ok('getLatestBlock', seq);
  });

  await suite.run('[Stellar] getBalance (stroops)', async () => {
    const bal = await manager.getBalance(fx.address);
    assert(/^\d+$/.test(bal), `Must be decimal (got '${bal}')`);
    ok('getBalance', `${bal} stroops`);
  });

  await suite.run('[Stellar] getTransactionStatus', async () => {
    const status = await manager.getTransactionStatus(fx.txHash);
    assertOneOf(status, ['confirmed', 'failed', 'pending', 'not_found'], 'status');
    ok('getTransactionStatus', status);
  });

  await suite.run('[Stellar] estimateFees (stroops)', async () => {
    const fee = await manager.estimateFees({});
    assert(fee >= 100n, `fee must be >= 100 stroops (got ${fee})`);
    ok('estimateFees', `${fee} stroops`);
  });
}

async function testTron(suite: TestSuite): Promise<void> {
  section('Tron Mainnet (TronGrid)');
  const manager = new KnotixManager(NODES.tron);
  const fx = FIXTURES.tron;

  await suite.run('[Tron] getLatestBlock', async () => {
    const block = await manager.getLatestBlock();
    assertPositiveInt(block, 'block');
    assert(block > 50_000_000, `Block should be > 50M (got ${block})`);
    ok('getLatestBlock', block);
  });

  await suite.run('[Tron] getBalance (SUN)', async () => {
    const bal = await manager.getBalance(fx.address);
    assert(/^\d+$/.test(bal), `Must be decimal (got '${bal}')`);
    ok('getBalance', `${bal} SUN`);
  });

  await suite.run('[Tron] getTransactionStatus', async () => {
    const status = await manager.getTransactionStatus(fx.txHash);
    assertOneOf(status, ['confirmed', 'failed', 'pending', 'not_found'], 'status');
    ok('getTransactionStatus', status);
  });

  await suite.run('[Tron] estimateFees (SUN)', async () => {
    const fee = await manager.estimateFees({});
    assert(fee === 267_000n, `Expected 267_000 SUN baseline (got ${fee})`);
    ok('estimateFees', `${fee} SUN`);
  });
}

async function testXrp(suite: TestSuite): Promise<void> {
  section('XRP Ledger Mainnet');
  const manager = new KnotixManager(NODES.xrp);
  const fx = FIXTURES.xrp;

  await suite.run('[XRP] getLatestBlock (ledger)', async () => {
    const seq = await manager.getLatestBlock();
    assertPositiveInt(seq, 'ledger');
    assert(seq > 80_000_000, `Ledger seq should be > 80M (got ${seq})`);
    ok('getLatestBlock', seq);
  });

  await suite.run('[XRP] getBalance (drops)', async () => {
    const bal = await manager.getBalance(fx.address);
    assert(/^\d+$/.test(bal), `Must be decimal (got '${bal}')`);
    ok('getBalance', `${bal} drops`);
  });

  await suite.run('[XRP] getTransactionStatus', async () => {
    const status = await manager.getTransactionStatus(fx.txHash);
    assertOneOf(status, ['confirmed', 'failed', 'pending', 'not_found'], 'status');
    ok('getTransactionStatus', status);
  });

  await suite.run('[XRP] estimateFees (drops)', async () => {
    const fee = await manager.estimateFees({});
    assert(fee >= 10n, `fee must be >= 10 drops (got ${fee})`);
    ok('estimateFees', `${fee} drops`);
  });
}

async function testCardano(suite: TestSuite): Promise<void> {
  section('Cardano Mainnet (Koios)');
  const manager = new KnotixManager(NODES.cardano);
  const fx = FIXTURES.cardano;

  await suite.run('[Cardano] getLatestBlock', async () => {
    const h = await manager.getLatestBlock();
    assertPositiveInt(h, 'height');
    assert(h > 9_000_000, `Block should be > 9M (got ${h})`);
    ok('getLatestBlock', h);
  });

  await suite.run('[Cardano] getTransactionStatus', async () => {
    const status = await manager.getTransactionStatus(fx.txHash);
    assertOneOf(status, ['confirmed', 'failed', 'pending', 'not_found'], 'status');
    ok('getTransactionStatus', status);
  });

  await suite.run('[Cardano] estimateFees (lovelace)', async () => {
    const fee = await manager.estimateFees({});
    assert(fee >= 100_000n, `fee must be >= 100k lovelace (got ${fee})`);
    ok('estimateFees', `${fee} lovelace`);
  });
}

async function testCosmos(suite: TestSuite): Promise<void> {
  section('Cosmos Hub');
  const manager = new KnotixManager(NODES.cosmos);
  const fx = FIXTURES.cosmos;

  await suite.run('[Cosmos] getLatestBlock', async () => {
    const h = await manager.getLatestBlock();
    assertPositiveInt(h, 'height');
    assert(h > 15_000_000, `Block should be > 15M (got ${h})`);
    ok('getLatestBlock', h);
  });

  await suite.run('[Cosmos] getBalance (uatom)', async () => {
    const bal = await manager.getBalance(fx.address);
    assert(/^\d+$/.test(bal), `Must be decimal (got '${bal}')`);
    ok('getBalance', `${bal} uatom`);
  });

  await suite.run('[Cosmos] getTransactionStatus', async () => {
    const status = await manager.getTransactionStatus(fx.txHash);
    assertOneOf(status, ['confirmed', 'failed', 'pending', 'not_found'], 'status');
    ok('getTransactionStatus', status);
  });

  await suite.run('[Cosmos] estimateFees (uatom)', async () => {
    const fee = await manager.estimateFees({});
    assert(fee >= 100n, `fee must be >= 100 uatom (got ${fee})`);
    ok('estimateFees', `${fee} uatom`);
  });
}

async function testAlgorand(suite: TestSuite): Promise<void> {
  section('Algorand Mainnet');
  const manager = new KnotixManager(NODES.algorand);
  const fx = FIXTURES.algorand;

  await suite.run('[Algorand] getLatestBlock (round)', async () => {
    const round = await manager.getLatestBlock();
    assertPositiveInt(round, 'round');
    assert(round > 30_000_000, `Round should be > 30M (got ${round})`);
    ok('getLatestBlock', round);
  });

  await suite.run('[Algorand] getBalance (microAlgos)', async () => {
    const bal = await manager.getBalance(fx.address);
    assert(/^\d+$/.test(bal), `Must be decimal (got '${bal}')`);
    ok('getBalance', `${bal} microAlgos`);
  });

  await suite.run('[Algorand] getTransactionStatus', async () => {
    const status = await manager.getTransactionStatus(fx.txHash);
    assertOneOf(status, ['confirmed', 'failed', 'pending', 'not_found'], 'status');
    ok('getTransactionStatus', status);
  });

  await suite.run('[Algorand] estimateFees (microAlgos)', async () => {
    const fee = await manager.estimateFees({});
    assert(fee >= 1_000n, `fee must be >= 1000 microAlgos (got ${fee})`);
    ok('estimateFees', `${fee} microAlgos`);
  });
}

async function testNear(suite: TestSuite): Promise<void> {
  section('NEAR Protocol Mainnet');
  const manager = new KnotixManager(NODES.near);
  const fx = FIXTURES.near;

  await suite.run('[NEAR] getLatestBlock', async () => {
    const h = await manager.getLatestBlock();
    assertPositiveInt(h, 'height');
    assert(h > 100_000_000, `Block should be > 100M (got ${h})`);
    ok('getLatestBlock', h);
  });

  await suite.run('[NEAR] getBalance (yoctoNEAR)', async () => {
    const bal = await manager.getBalance(fx.address);
    assert(/^\d+$/.test(bal), `Must be decimal (got '${bal}')`);
    ok('getBalance', `${bal} yNEAR`);
  });

  await suite.run('[NEAR] getTransactionStatus', async () => {
    const status = await manager.getTransactionStatus(fx.txHash);
    assertOneOf(status, ['confirmed', 'failed', 'pending', 'not_found'], 'status');
    ok('getTransactionStatus', status);
  });

  await suite.run('[NEAR] estimateFees (yoctoNEAR)', async () => {
    const fee = await manager.estimateFees({});
    assert(fee > 0n, `fee must be positive (got ${fee})`);
    ok('estimateFees', `${fee} yNEAR`);
  });
}

async function testSui(suite: TestSuite): Promise<void> {
  section('Sui Mainnet');
  const manager = new KnotixManager(NODES.sui);
  const fx = FIXTURES.sui;

  await suite.run('[Sui] getLatestBlock (checkpoint)', async () => {
    const seq = await manager.getLatestBlock();
    assertPositiveInt(seq, 'checkpoint');
    ok('getLatestBlock', seq);
  });

  await suite.run('[Sui] getBalance (MIST)', async () => {
    const bal = await manager.getBalance(fx.address);
    assert(/^\d+$/.test(bal), `Must be decimal (got '${bal}')`);
    ok('getBalance', `${bal} MIST`);
  });

  await suite.run('[Sui] getTransactionStatus', async () => {
    const status = await manager.getTransactionStatus(fx.txHash);
    assertOneOf(status, ['confirmed', 'failed', 'pending', 'not_found'], 'status');
    ok('getTransactionStatus', status);
  });

  await suite.run('[Sui] estimateFees', async () => {
    const fee = await manager.estimateFees({});
    assert(fee > 0n, `fee must be positive (got ${fee})`);
    ok('estimateFees', `${fee} MIST`);
  });
}

async function testAptos(suite: TestSuite): Promise<void> {
  section('Aptos Mainnet');
  const manager = new KnotixManager(NODES.aptos);
  const fx = FIXTURES.aptos;

  await suite.run('[Aptos] getLatestBlock', async () => {
    const h = await manager.getLatestBlock();
    assertPositiveInt(h, 'block');
    ok('getLatestBlock', h);
  });

  await suite.run('[Aptos] getBalance (Octa)', async () => {
    const bal = await manager.getBalance(fx.address);
    assert(/^\d+$/.test(bal), `Must be decimal (got '${bal}')`);
    ok('getBalance', `${bal} Octa`);
  });

  await suite.run('[Aptos] getTransactionStatus', async () => {
    const status = await manager.getTransactionStatus(fx.txHash);
    assertOneOf(status, ['confirmed', 'failed', 'pending', 'not_found'], 'status');
    ok('getTransactionStatus', status);
  });

  await suite.run('[Aptos] estimateFees', async () => {
    const fee = await manager.estimateFees({});
    assert(fee > 0n, `fee must be positive (got ${fee})`);
    ok('estimateFees', `${fee} Octa`);
  });
}

async function testPolkadot(suite: TestSuite): Promise<void> {
  section('Polkadot Mainnet');
  const manager = new KnotixManager(NODES.polkadot);
  const fx = FIXTURES.polkadot;

  await suite.run('[Polkadot] getLatestBlock', async () => {
    const h = await manager.getLatestBlock();
    assertPositiveInt(h, 'block');
    assert(h > 20_000_000, `Block should be > 20M (got ${h})`);
    ok('getLatestBlock', h);
  });

  await suite.run('[Polkadot] getBalance (Planck)', async () => {
    const bal = await manager.getBalance(fx.address);
    assert(/^\d+$/.test(bal), `Must be decimal (got '${bal}')`);
    ok('getBalance', `${bal} Planck`);
  });

  await suite.run('[Polkadot] estimateFees (Planck)', async () => {
    const fee = await manager.estimateFees({});
    assert(fee > 0n, `fee must be positive (got ${fee})`);
    ok('estimateFees', `${fee} Planck`);
  });
}

async function testTezos(suite: TestSuite): Promise<void> {
  section('Tezos Mainnet');
  const manager = new KnotixManager(NODES.tezos);
  const fx = FIXTURES.tezos;

  await suite.run('[Tezos] getLatestBlock (level)', async () => {
    const level = await manager.getLatestBlock();
    assertPositiveInt(level, 'level');
    assert(level > 5_000_000, `Level should be > 5M (got ${level})`);
    ok('getLatestBlock', level);
  });

  await suite.run('[Tezos] getBalance (mutez)', async () => {
    const bal = await manager.getBalance(fx.address);
    assert(/^\d+$/.test(bal), `Must be decimal (got '${bal}')`);
    ok('getBalance', `${bal} mutez`);
  });

  await suite.run('[Tezos] getTransactionStatus', async () => {
    const status = await manager.getTransactionStatus(fx.txHash);
    assertOneOf(status, ['confirmed', 'failed', 'pending', 'not_found'], 'status');
    ok('getTransactionStatus', status);
  });

  await suite.run('[Tezos] estimateFees (mutez)', async () => {
    const fee = await manager.estimateFees({});
    assert(fee >= 1_000n, `fee must be >= 1000 mutez (got ${fee})`);
    ok('estimateFees', `${fee} mutez`);
  });
}

async function testHedera(suite: TestSuite): Promise<void> {
  section('Hedera Mainnet (Mirror Node)');
  const manager = new KnotixManager(NODES.hedera);
  const fx = FIXTURES.hedera;

  await suite.run('[Hedera] getLatestBlock', async () => {
    const h = await manager.getLatestBlock();
    assertPositiveInt(h, 'block');
    ok('getLatestBlock', h);
  });

  await suite.run('[Hedera] getBalance (tinybars)', async () => {
    const bal = await manager.getBalance(fx.address);
    assert(/^\d+$/.test(bal), `Must be decimal (got '${bal}')`);
    ok('getBalance', `${bal} tinybars`);
  });

  await suite.run('[Hedera] getTransactionStatus', async () => {
    const status = await manager.getTransactionStatus(fx.txHash);
    assertOneOf(status, ['confirmed', 'failed', 'pending', 'not_found'], 'status');
    ok('getTransactionStatus', status);
  });

  await suite.run('[Hedera] estimateFees (tinybars)', async () => {
    const fee = await manager.estimateFees({});
    assert(fee > 0n, `fee must be positive (got ${fee})`);
    ok('estimateFees', `${fee} tinybars`);
  });
}

async function testMultiversX(suite: TestSuite): Promise<void> {
  section('MultiversX Mainnet');
  const manager = new KnotixManager(NODES.multiversx);
  const fx = FIXTURES.multiversx;

  await suite.run('[MultiversX] getLatestBlock (nonce)', async () => {
    const nonce = await manager.getLatestBlock();
    assertPositiveInt(nonce, 'nonce');
    ok('getLatestBlock', nonce);
  });

  await suite.run('[MultiversX] getBalance (denomination)', async () => {
    const bal = await manager.getBalance(fx.address);
    assert(/^\d+$/.test(bal), `Must be decimal (got '${bal}')`);
    ok('getBalance', `${bal} (denomination)`);
  });

  await suite.run('[MultiversX] getTransactionStatus', async () => {
    const status = await manager.getTransactionStatus(fx.txHash);
    assertOneOf(status, ['confirmed', 'failed', 'pending', 'not_found'], 'status');
    ok('getTransactionStatus', status);
  });

  await suite.run('[MultiversX] estimateFees', async () => {
    const fee = await manager.estimateFees({});
    assert(fee > 0n, `fee must be positive (got ${fee})`);
    ok('estimateFees', `${fee} (denomination)`);
  });
}

// ─── Token Balances ────────────────────────────────────────────────────────────

async function testTokens(suite: TestSuite): Promise<void> {
  section('Token Balances');

  await suite.run('[Ethereum] getTokenBalance USDT', async () => {
    const fx = TOKEN_FIXTURES.ethereum;
    const bal = await new KnotixManager(NODES.ethereum).getTokenBalance(fx.holder, fx.usdt);
    assert(/^\d+$/.test(bal), `Must be decimal (got '${bal}')`);
    ok('getTokenBalance USDT', `${bal} (raw)`);
  });

  await suite.run('[Ethereum] getTokenBalances batch (USDT + USDC + WETH)', async () => {
    const fx = TOKEN_FIXTURES.ethereum;
    const map = await new KnotixManager(NODES.ethereum).getTokenBalances(fx.holder, [fx.usdt, fx.usdc, fx.weth]);
    assert(map.size === 3, `Expected 3 entries, got ${map.size}`);
    for (const [addr, bal] of map) {
      assert(/^\d+$/.test(bal), `Balance for ${addr} must be decimal`);
      info(`  ${addr.slice(0, 10)}… = ${bal}`);
    }
    ok('getTokenBalances batch', `${map.size} tokens`);
  });

  await suite.run('[BSC] getTokenBalance USDT BEP-20', async () => {
    const fx = TOKEN_FIXTURES.bsc;
    const bal = await new KnotixManager(NODES.bsc).getTokenBalance(fx.holder, fx.usdt);
    assert(/^\d+$/.test(bal), `Must be decimal (got '${bal}')`);
    ok('getTokenBalance BSC USDT', `${bal} (raw)`);
  });

  await suite.run('[Polygon] getTokenBalance USDC', async () => {
    const fx = TOKEN_FIXTURES.polygon;
    const bal = await new KnotixManager(NODES.polygon).getTokenBalance(fx.holder, fx.usdc);
    assert(/^\d+$/.test(bal), `Must be decimal (got '${bal}')`);
    ok('getTokenBalance Polygon USDC', `${bal} (raw)`);
  });

  await suite.run('[Avalanche] getTokenBalance USDC', async () => {
    const fx = TOKEN_FIXTURES.avalanche;
    const bal = await new KnotixManager(NODES.avalanche).getTokenBalance(fx.holder, fx.usdc);
    assert(/^\d+$/.test(bal), `Must be decimal (got '${bal}')`);
    ok('getTokenBalance Avalanche USDC', `${bal} (raw)`);
  });

  await suite.run('[Solana] getTokenBalance USDC (SPL)', async () => {
    const fx = TOKEN_FIXTURES.solana;
    const bal = await new KnotixManager(NODES.solana).getTokenBalance(fx.holder, fx.usdc);
    assert(/^\d+$/.test(bal), `Must be decimal (got '${bal}')`);
    ok('getTokenBalance Solana USDC', `${bal} (raw)`);
  });

  await suite.run('[Tron] getTokenBalance USDT TRC-20', async () => {
    const fx = TOKEN_FIXTURES.tron;
    const bal = await new KnotixManager(NODES.tron).getTokenBalance(fx.holder, fx.usdt);
    assert(/^\d+$/.test(bal), `Must be decimal (got '${bal}')`);
    ok('getTokenBalance Tron USDT', `${bal} (raw)`);
  });

  await suite.run('[Stellar] getTokenBalance USDC', async () => {
    const fx = TOKEN_FIXTURES.stellar;
    const bal = await new KnotixManager(NODES.stellar).getTokenBalance(fx.holder, fx.usdc);
    assert(/^\d+$/.test(bal), `Must be decimal (got '${bal}')`);
    ok('getTokenBalance Stellar USDC', `${bal} stroops`);
  });

  await suite.run('[Bitcoin] getTokenBalance throws KnotixUnsupportedOperationError', async () => {
    let threw = false;
    try {
      await new KnotixManager(NODES.bitcoin).getTokenBalance(FIXTURES.bitcoin.address, { address: 'fake' });
    } catch (err) {
      threw = true;
      assert(err instanceof KnotixUnsupportedOperationError, `Expected KnotixUnsupportedOperationError, got ${String(err)}`);
    }
    assert(threw, 'Expected an error to be thrown');
    ok('getTokenBalance UTXO unsupported', 'threw KnotixUnsupportedOperationError');
  });

  await suite.run('[Dogecoin] getTokenBalance throws KnotixUnsupportedOperationError', async () => {
    let threw = false;
    try {
      await new KnotixManager(NODES.dogecoin).getTokenBalance(FIXTURES.dogecoin.address, { address: 'fake' });
    } catch (err) {
      threw = true;
      assert(err instanceof KnotixUnsupportedOperationError, `Expected KnotixUnsupportedOperationError, got ${String(err)}`);
    }
    assert(threw, 'Expected an error to be thrown');
    ok('getTokenBalance Doge unsupported', 'threw KnotixUnsupportedOperationError');
  });
}

// ─── Resilience ────────────────────────────────────────────────────────────────

async function testResilience(suite: TestSuite): Promise<void> {
  section('Resilience — Failover & Error Handling');

  await suite.run('dead primary node triggers failover to healthy secondary', async () => {
    const manager = new KnotixManager({
      ...NODES.ethereum,
      rpcUrls: ['https://totally-dead-node.invalid', ...NODES.ethereum.rpcUrls],
      maxRetries: 4,
    });
    const block = await manager.getLatestBlock();
    assertPositiveInt(block, 'block');
    const dead = manager.getNodeHealth().find(n => n.url.includes('invalid'));
    assert(dead !== undefined, 'Dead node must be in health list');
    assert(dead.failures > 0, `Dead node must have recorded failures (got ${dead.failures})`);
    ok('failover succeeded', `block ${block}, dead node failures: ${dead.failures}`);
  });

  await suite.run('all-nodes-dead throws KnotixAllNodesFailedError or KnotixNodeDownError', async () => {
    const manager = new KnotixManager({
      name: 'Dead Network',
      chainFamily: 'evm',
      rpcUrls: ['https://dead-1.invalid', 'https://dead-2.invalid'],
      requestTimeout: 2_000,
      maxRetries: 2,
    });
    let threw = false;
    try {
      await manager.getLatestBlock();
    } catch (err) {
      threw = true;
      const isExpected = err instanceof KnotixAllNodesFailedError || err instanceof KnotixNodeDownError;
      assert(isExpected, `Expected KnotixAllNodesFailedError, got ${String(err)}`);
    }
    assert(threw, 'Expected an error to be thrown');
    ok('all-nodes-failed error thrown correctly');
  });

  await suite.run('cache prevents network calls after nodes go dark', async () => {
    const manager = new KnotixManager({ ...NODES.ethereum, cacheTime: 10_000 });
    await manager.getBalance(FIXTURES.ethereum.address);

    const hackNodes = (manager as unknown as { nodes: Array<{ backoffUntil: number }> }).nodes;
    hackNodes.forEach(n => { n.backoffUntil = Date.now() + 60_000; });

    const start = performance.now();
    const bal = await manager.getBalance(FIXTURES.ethereum.address);
    const ms = performance.now() - start;
    assert(ms < 5, `Cache hit must be < 5ms (got ${ms.toFixed(1)}ms)`);
    assertNonEmpty(bal, 'balance from cache');
    ok('cache served balance without network', `${ms.toFixed(1)}ms`);
  });
}

// ─── Entry Point ───────────────────────────────────────────────────────────────

export async function runSmoke(): Promise<void> {
  header('Knotix RPC Connector — Smoke Test Suite');
  info('Hitting live mainnet nodes — requires internet access\n');

  const suite = new TestSuite();

  // ── EVM (17) ────────────────────────────────────────────────────────────────
  await testEthereum(suite);
  await testBsc(suite);
  await testPolygon(suite);
  await testAvalanche(suite);
  await testArbitrum(suite);
  await testOptimism(suite);
  await testBase(suite);
  await testFantom(suite);
  await testCronos(suite);
  await testGnosis(suite);
  await testCelo(suite);
  await testMoonbeam(suite);
  await testAurora(suite);
  await testZkSync(suite);
  await testLinea(suite);
  await testScroll(suite);
  await testMantle(suite);

  // ── Non-EVM (17) ────────────────────────────────────────────────────────────
  await testSolana(suite);
  await testBitcoin(suite);
  await testLitecoin(suite);
  await testDogecoin(suite);
  await testStellar(suite);
  await testTron(suite);
  await testXrp(suite);
  await testCardano(suite);
  await testCosmos(suite);
  await testAlgorand(suite);
  await testNear(suite);
  await testSui(suite);
  await testAptos(suite);
  await testPolkadot(suite);
  await testTezos(suite);
  await testHedera(suite);
  await testMultiversX(suite);

  // ── Tokens + Resilience ─────────────────────────────────────────────────────
  await testTokens(suite);
  await testResilience(suite);

  suite.summary();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runSmoke().catch(err => { console.error(err); process.exit(1); });
}
