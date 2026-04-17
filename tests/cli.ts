#!/usr/bin/env node
/**
 * Interactive CLI for testing any Knotix provider against live mainnet nodes.
 *
 * Usage:
 *   npx tsx tests/cli.ts <chain> <command> [args...]
 *   npx tsx tests/cli.ts smoke
 *   npx tsx tests/cli.ts health <chain>
 *
 * Run without arguments to see full usage.
 */

import { KnotixManager } from '../src/index.js';
import type { Transaction } from '../src/types.js';
import { NODES, FIXTURES } from './nodes.js';
import { header, section, ok, fail, info, warn, timer, printUsage } from './utils.js';
import { runSmoke } from './smoke.js';

// ─── Manager Factory ───────────────────────────────────────────────────────────

type ChainKey = keyof typeof NODES;

function getManager(chain: string): KnotixManager {
  if (!(chain in NODES)) {
    console.error(`Unknown chain '${chain}'. Valid: ${Object.keys(NODES).join(', ')}`);
    process.exit(1);
  }
  return new KnotixManager(NODES[chain as ChainKey]);
}

// ─── Command Handlers ──────────────────────────────────────────────────────────

async function cmdGetBalance(manager: KnotixManager, address: string): Promise<void> {
  const elapsed = timer();
  const balance = await manager.getBalance(address);
  ok(`getBalance`, `${balance}  (${elapsed()})`);
  info(`address: ${address}`);

  // Second call should be served from cache
  const t2 = timer();
  const cached = await manager.getBalance(address);
  ok(`getBalance (cached)`, `${cached}  (${t2()})`);
}

async function cmdGetBalances(manager: KnotixManager, addresses: string[]): Promise<void> {
  const elapsed = timer();
  const map = await manager.getBalances(addresses);
  ok(`getBalances — ${addresses.length} addresses in one batch  (${elapsed()})`);
  for (const [addr, bal] of map) {
    info(`  ${addr}  →  ${bal}`);
  }
}

async function cmdGetLatestBlock(manager: KnotixManager): Promise<void> {
  const elapsed = timer();
  const block = await manager.getLatestBlock();
  ok(`getLatestBlock`, `${block}  (${elapsed()})`);
}

async function cmdGetTransactionStatus(manager: KnotixManager, txHash: string): Promise<void> {
  const elapsed = timer();
  const status = await manager.getTransactionStatus(txHash);
  ok(`getTransactionStatus`, `${status}  (${elapsed()})`);
  info(`tx: ${txHash}`);
}

async function cmdEstimateFees(
  manager: KnotixManager,
  from?: string,
  to?: string,
  value?: string,
): Promise<void> {
  const tx: Transaction = {
    from,
    to,
    value: value !== undefined ? BigInt(value) : undefined,
  };
  const elapsed = timer();
  const fee = await manager.estimateFees(tx);
  ok(`estimateFees`, `${fee.toString()}  (${elapsed()})`);
}

async function cmdHealth(manager: KnotixManager): Promise<void> {
  const nodes = manager.getNodeHealth();
  section('Node Health');
  for (const node of nodes) {
    const status = node.healthy ? '✓ healthy' : `⚠ back-off ${node.backoffRemainingMs}ms`;
    const failures = node.failures > 0 ? ` [${node.failures} failure(s)]` : '';
    info(`${node.url}  —  ${status}${failures}`);
  }
}

// ─── Demo: Failover Simulation ─────────────────────────────────────────────────

async function cmdFailoverDemo(chain: ChainKey): Promise<void> {
  const config = {
    ...NODES[chain],
    // Inject a dead node at the front of the list
    rpcUrls: ['https://totally-dead-node.invalid', ...NODES[chain].rpcUrls],
    maxRetries: 3,
  };
  const manager = new KnotixManager(config);

  header('Failover Demo — first node is unreachable');
  info(`Nodes: ${config.rpcUrls.join(', ')}`);

  const elapsed = timer();
  try {
    const block = await manager.getLatestBlock();
    ok(`getLatestBlock succeeded after failover`, `${block}  (${elapsed()})`);
  } catch (err) {
    fail(`getLatestBlock`, err);
  }

  await cmdHealth(manager);
}

// ─── Entrypoint ────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const [, , chainArg, ...rest] = process.argv;

  if (!chainArg || chainArg === '--help' || chainArg === '-h') {
    printUsage();
    return;
  }

  // Special top-level commands
  if (chainArg === 'smoke') {
    await runSmoke();
    return;
  }

  if (chainArg === 'health') {
    const chain = rest[0];
    if (!chain) { printUsage(); return; }
    const manager = getManager(chain);
    await cmdHealth(manager);
    return;
  }

  if (chainArg === 'failover') {
    const chain = (rest[0] ?? 'ethereum') as ChainKey;
    await cmdFailoverDemo(chain);
    return;
  }

  // Chain + command routing
  const chain = chainArg as ChainKey;
  const command = rest[0];
  const args = rest.slice(1);

  if (!command) {
    printUsage();
    return;
  }

  const manager = getManager(chain);
  const fixtures = FIXTURES[chain as keyof typeof FIXTURES];

  header(`${NODES[chain]?.name ?? chain}  —  ${command}`);

  try {
    switch (command) {
      case 'getBalance': {
        const addr = args[0] ?? ('address' in fixtures ? fixtures.address : undefined);
        if (!addr) throw new Error('Provide an address argument');
        await cmdGetBalance(manager, addr);
        break;
      }

      case 'getBalances': {
        const addresses = args.length > 0
          ? args
          : 'address' in fixtures && 'addressAlt' in fixtures
            ? [fixtures.address as string, fixtures.addressAlt as string]
            : [];
        if (addresses.length === 0) throw new Error('Provide at least one address');
        await cmdGetBalances(manager, addresses);
        break;
      }

      case 'getLatestBlock':
        await cmdGetLatestBlock(manager);
        break;

      case 'getTransactionStatus': {
        const hash = args[0]
          ?? ('txHash' in fixtures ? fixtures.txHash : undefined)
          ?? ('txSignature' in fixtures ? fixtures.txSignature : undefined);
        if (!hash) throw new Error('Provide a transaction hash/signature');
        await cmdGetTransactionStatus(manager, hash);
        break;
      }

      case 'estimateFees':
        await cmdEstimateFees(manager, args[0], args[1], args[2]);
        break;

      case 'health':
        await cmdHealth(manager);
        break;

      default:
        warn(`Unknown command '${command}'`, 'run without args to see help');
        printUsage();
    }
  } catch (err) {
    fail(command, err);
    process.exitCode = 1;
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
