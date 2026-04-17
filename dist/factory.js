import { EvmProvider } from './providers/evm.js';
import { SolanaProvider } from './providers/solana.js';
import { UtxoProvider } from './providers/utxo.js';
import { StellarProvider } from './providers/stellar.js';
/**
 * Instantiates the correct chain-family provider for a given RPC URL.
 * The manager calls this for each URL in `NetworkConfig.rpcUrls`.
 */
export class ProviderFactory {
    static create(url, config) {
        const timeout = config.requestTimeout ?? 10_000;
        switch (config.chainFamily) {
            case 'evm':
                return new EvmProvider(url, timeout);
            case 'solana':
                return new SolanaProvider(url, timeout);
            case 'utxo':
                return new UtxoProvider(url, timeout);
            case 'stellar':
                return new StellarProvider(url, timeout);
            default: {
                // Exhaustiveness check — TypeScript will error if a new ChainFamily is added
                // without updating this switch.
                const unreachable = config.chainFamily;
                throw new Error(`Unsupported chain family: ${String(unreachable)}`);
            }
        }
    }
}
//# sourceMappingURL=factory.js.map