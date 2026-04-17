import type { IKnotixProvider, NetworkConfig } from './types.js';
/**
 * Instantiates the correct chain-family provider for a given RPC URL.
 * The manager calls this for each URL in `NetworkConfig.rpcUrls`.
 */
export declare class ProviderFactory {
    static create(url: string, config: NetworkConfig): IKnotixProvider;
}
//# sourceMappingURL=factory.d.ts.map