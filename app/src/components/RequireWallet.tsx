"use client";

import type { ReactNode } from "react";
import type { Address } from "viem";
import { useConnection } from "wagmi";
import { SUPPORTED_CHAIN_ID } from "@/lib/contracts";

/** Renders `children` with the account only when a wallet is connected to BSC testnet. */
export function RequireWallet({
  children,
  disconnected,
}: {
  children: (account: Address) => ReactNode;
  disconnected?: ReactNode;
}) {
  const { address, chainId, status } = useConnection();
  if (status === "connecting" || status === "reconnecting") {
    return <p className="text-sm text-muted">Connecting to your wallet…</p>;
  }
  if (!address) {
    return (
      disconnected ?? <p className="text-sm text-muted">Connect a wallet with the button at the top to continue.</p>
    );
  }
  if (chainId !== SUPPORTED_CHAIN_ID) {
    return <p className="text-sm text-warning">Switch your wallet to BSC testnet with the button at the top.</p>;
  }
  return <>{children(address)}</>;
}
