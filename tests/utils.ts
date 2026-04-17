// ─── Terminal Colours ──────────────────────────────────────────────────────────

const c = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  white: '\x1b[37m',
};

export function ok(label: string, value?: unknown): void {
  const val = value !== undefined ? `  ${c.dim}→ ${String(value)}${c.reset}` : '';
  console.log(`  ${c.green}✓${c.reset}  ${label}${val}`);
}

export function fail(label: string, err: unknown): void {
  const msg = err instanceof Error ? err.message : String(err);
  console.log(`  ${c.red}✗${c.reset}  ${label}`);
  console.log(`     ${c.dim}${msg}${c.reset}`);
}

export function warn(label: string, note: string): void {
  console.log(`  ${c.yellow}⚠${c.reset}  ${label}  ${c.dim}(${note})${c.reset}`);
}

export function section(title: string): void {
  console.log(`\n${c.bold}${c.blue}▶ ${title}${c.reset}`);
}

export function header(title: string): void {
  const line = '─'.repeat(60);
  console.log(`\n${c.bold}${c.cyan}${line}${c.reset}`);
  console.log(`${c.bold}${c.cyan}  ${title}${c.reset}`);
  console.log(`${c.bold}${c.cyan}${line}${c.reset}`);
}

export function info(msg: string): void {
  console.log(`  ${c.dim}${msg}${c.reset}`);
}

// ─── Timer ─────────────────────────────────────────────────────────────────────

export function timer(): () => string {
  const start = performance.now();
  return () => `${(performance.now() - start).toFixed(0)}ms`;
}

// ─── Test Runner ───────────────────────────────────────────────────────────────

interface TestResult {
  name: string;
  passed: boolean;
  durationMs: number;
  error?: string;
}

export class TestSuite {
  private readonly results: TestResult[] = [];

  async run(name: string, fn: () => Promise<void>): Promise<void> {
    const elapsed = timer();
    try {
      await fn();
      const ms = parseFloat(elapsed());
      this.results.push({ name, passed: true, durationMs: ms });
    } catch (err) {
      const ms = parseFloat(elapsed());
      const error = err instanceof Error ? err.message : String(err);
      this.results.push({ name, passed: false, durationMs: ms, error });
      fail(name, err);
    }
  }

  summary(): void {
    const passed = this.results.filter(r => r.passed).length;
    const total = this.results.length;
    const totalMs = this.results.reduce((s, r) => s + r.durationMs, 0);

    console.log(`\n${'─'.repeat(60)}`);
    if (passed === total) {
      console.log(`${c.green}${c.bold}  All ${total} tests passed${c.reset}  ${c.dim}(${totalMs.toFixed(0)}ms)${c.reset}`);
    } else {
      console.log(`${c.red}${c.bold}  ${passed}/${total} tests passed${c.reset}  ${c.dim}(${totalMs.toFixed(0)}ms)${c.reset}`);
      for (const r of this.results.filter(r => !r.passed)) {
        console.log(`  ${c.red}✗${c.reset}  ${r.name}: ${c.dim}${r.error ?? ''}${c.reset}`);
      }
    }

    process.exitCode = passed === total ? 0 : 1;
  }
}

// ─── Assertion Helpers ─────────────────────────────────────────────────────────

export function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

export function assertNonEmpty(value: string, label: string): void {
  assert(typeof value === 'string' && value.trim().length > 0, `${label} must be a non-empty string`);
}

export function assertPositiveInt(value: number, label: string): void {
  assert(Number.isInteger(value) && value > 0, `${label} must be a positive integer (got ${value})`);
}

export function assertBigintGte(value: bigint, min: bigint, label: string): void {
  assert(value >= min, `${label} must be >= ${min} (got ${value})`);
}

export function assertOneOf<T extends string>(value: T, options: ReadonlyArray<T>, label: string): void {
  assert(options.includes(value), `${label} must be one of [${options.join(', ')}] (got '${value}')`);
}

// ─── Usage Helper ──────────────────────────────────────────────────────────────

export function printUsage(): void {
  console.log(`
${c.bold}${c.cyan}Knotix RPC Connector — CLI Test Tool${c.reset}

${c.bold}Usage:${c.reset}
  npx tsx tests/cli.ts <chain> <command> [args...]
  npx tsx tests/cli.ts smoke
  npx tsx tests/cli.ts health <chain>

${c.bold}Chains:${c.reset}
  ethereum   Ethereum Mainnet    (EVM — Ankr / PublicNode / LlamaRPC)
  bsc        BNB Smart Chain     (EVM — Ankr / Binance / PublicNode)
  polygon    Polygon Mainnet     (EVM — Ankr / polygon-rpc.com)
  avalanche  Avalanche C-Chain   (EVM — Ankr / avax.network)
  solana     Solana Mainnet-Beta
  bitcoin    Bitcoin Mainnet     (Blockstream Esplora)
  litecoin   Litecoin Mainnet    (Litecoin Space Esplora)
  stellar    Stellar Mainnet     (Horizon)
  tron       Tron Mainnet        (TronGrid)

${c.bold}Commands:${c.reset}
  getBalance <address>
  getBalances <addr1> <addr2> ...     EVM batch call
  getLatestBlock
  getTransactionStatus <hash>
  estimateFees [from] [to] [value]
  health                              Node health snapshot

${c.bold}Special:${c.reset}
  smoke                               Run automated smoke tests on all chains
  health <chain>                      Print node health for a chain
  failover <chain>                    Demo failover with a dead primary node

${c.bold}Examples:${c.reset}
  npx tsx tests/cli.ts ethereum getBalance 0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045
  npx tsx tests/cli.ts ethereum getBalances 0xAddr1 0xAddr2 0xAddr3
  npx tsx tests/cli.ts bsc getLatestBlock
  npx tsx tests/cli.ts polygon getLatestBlock
  npx tsx tests/cli.ts avalanche getLatestBlock
  npx tsx tests/cli.ts solana getLatestBlock
  npx tsx tests/cli.ts bitcoin getBalance 1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa
  npx tsx tests/cli.ts litecoin getLatestBlock
  npx tsx tests/cli.ts stellar getLatestBlock
  npx tsx tests/cli.ts tron getBalance TN3W4H6rK2ce4vX9YnFQHwKENnHjoxb3m
  npx tsx tests/cli.ts smoke
  npx tsx tests/cli.ts health ethereum
`);
}
