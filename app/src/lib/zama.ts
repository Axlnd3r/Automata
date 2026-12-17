import { createConfig as createZamaConfig } from "@zama-fhe/react-sdk/wagmi";
import { indexedDBStorage } from "@zama-fhe/sdk";
import { bscTestnet as fheBscTestnet } from "@zama-fhe/sdk/chains";
import { web } from "@zama-fhe/sdk/web";
import { defineChain } from "viem";
import { bscTestnet } from "viem/chains";
import { createConfig, createStorage, http } from "wagmi";
import { injected } from "wagmi/connectors/injected";

// Protocol addresses come from the SDK preset; only the RPC can be overridden.
// `||` rather than `??`: Next.js replaces an unset NEXT_PUBLIC_* variable with "".
const rpcUrl = process.env.NEXT_PUBLIC_BSC_RPC_URL || fheBscTestnet.network;

export const chain = defineChain({ ...bscTestnet, rpcUrls: { default: { http: [rpcUrl] } } });

// Module-level: recreating either config on re-render would reset wagmi and the SDK.
export const wagmiConfig = createConfig({
  chains: [chain],
  transports: { [chain.id]: http(rpcUrl) },
  connectors: [injected()],
  storage: createStorage({ storage: typeof window === "undefined" ? undefined : window.localStorage }),
  // The page is server-rendered as disconnected; the stored connection is restored after mount.
  ssr: true,
});

export const zamaConfig = createZamaConfig({
  wagmiConfig,
  chains: [{ ...fheBscTestnet, network: rpcUrl }],
  relayers: { [chain.id]: web() },
  storage: indexedDBStorage,
  permitStorage: indexedDBStorage,
  // Short-lived permits (days). The SDK also wipes permits and keys when the account changes.
  permitTTL: 1,
});

declare module "wagmi" {
  interface Register {
    config: typeof wagmiConfig;
  }
}
