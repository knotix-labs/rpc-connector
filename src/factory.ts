import type { IKnotixProvider, NetworkConfig } from './types.js';
import { EvmProvider } from './providers/evm.js';
import { SolanaProvider } from './providers/solana.js';
import { UtxoProvider } from './providers/utxo.js';
import { StellarProvider } from './providers/stellar.js';
import { TronProvider } from './providers/tron.js';
import { XrpProvider } from './providers/xrp.js';
import { DogeProvider } from './providers/doge.js';
import { CardanoProvider } from './providers/cardano.js';
import { CosmosProvider } from './providers/cosmos.js';
import { AlgorandProvider } from './providers/algorand.js';
import { NearProvider } from './providers/near.js';
import { SuiProvider } from './providers/sui.js';
import { AptosProvider } from './providers/aptos.js';
import { PolkadotProvider } from './providers/polkadot.js';
import { TezosProvider } from './providers/tezos.js';
import { HederaProvider } from './providers/hedera.js';
import { MultiversXProvider } from './providers/multiversx.js';

/**
 * Instantiates the correct chain-family provider for a given RPC URL.
 * The manager calls this for each URL in `NetworkConfig.rpcUrls`.
 */
export class ProviderFactory {
  static create(url: string, config: NetworkConfig): IKnotixProvider {
    const timeout = config.requestTimeout ?? 10_000;

    switch (config.chainFamily) {
      case 'evm':         return new EvmProvider(url, timeout);
      case 'solana':      return new SolanaProvider(url, timeout);
      case 'utxo':        return new UtxoProvider(url, timeout);
      case 'stellar':     return new StellarProvider(url, timeout);
      case 'tron':        return new TronProvider(url, timeout);
      case 'xrp':         return new XrpProvider(url, timeout);
      case 'doge':        return new DogeProvider(url, timeout);
      case 'cardano':     return new CardanoProvider(url, timeout);
      case 'cosmos':      return new CosmosProvider(url, timeout);
      case 'algorand':    return new AlgorandProvider(url, timeout);
      case 'near':        return new NearProvider(url, timeout);
      case 'sui':         return new SuiProvider(url, timeout);
      case 'aptos':       return new AptosProvider(url, timeout);
      case 'polkadot':    return new PolkadotProvider(url, timeout);
      case 'tezos':       return new TezosProvider(url, timeout);
      case 'hedera':      return new HederaProvider(url, timeout);
      case 'multiversx':  return new MultiversXProvider(url, timeout);

      default: {
        const unreachable: never = config.chainFamily;
        throw new Error(`Unsupported chain family: ${String(unreachable)}`);
      }
    }
  }
}
