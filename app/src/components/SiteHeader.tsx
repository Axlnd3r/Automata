"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { useConnect, useConnection, useDisconnect, useSwitchChain } from "wagmi";
import { injected } from "wagmi/connectors/injected";
import { SUPPORTED_CHAIN_ID } from "@/lib/contracts";
import { describeError } from "@/lib/errors";
import { shortHex } from "@/lib/format";

import { RoleLinks } from "./RoleLinks";
import { PrivacyDetails } from "./PrivacyDetails";
import { Wordmark } from "./DisplayType";

function ActiveNavLinks() {
  const pathname = usePathname();
  if (pathname !== "/") return <RoleLinks pathname={pathname} />;
  return (
    <nav className="home-start" aria-label="Get started">
      <Link href="/demo" className="try-demo">
        Try demo<span aria-hidden="true"> / No wallet</span>
      </Link>
      <Link href="/organizer">Create campaign</Link>
      <PrivacyDetails />
    </nav>
  );
}

function WalletControls() {
  const { address, chainId, status } = useConnection();
  const connect = useConnect();
  const disconnect = useDisconnect();
  const switchChain = useSwitchChain();

  if (status !== "connected" || !address) {
    return (
      <>
        <div className="wallet">
          <span className="network telemetry">BSC testnet</span>
          <button
            type="button"
            className="btn connect"
            disabled={connect.isPending || status === "reconnecting"}
            onClick={() => connect.mutate({ connector: injected() })}
          >
            {connect.isPending ? "Connecting…" : "Connect wallet"}
          </button>
        </div>
        {connect.isError && (
          <p className="wallet-error" role="alert">
            {describeError(connect.error, "Could not connect.")} Install or unlock a browser wallet and try again.
          </p>
        )}
      </>
    );
  }

  return (
    <div className="wallet connected">
      {chainId === SUPPORTED_CHAIN_ID ? (
        <span className="network telemetry">BSC testnet</span>
      ) : (
        <button
          type="button"
          className="btn btn-sm btn-warning"
          disabled={switchChain.isPending}
          onClick={() => switchChain.mutate({ chainId: SUPPORTED_CHAIN_ID })}
        >
          {switchChain.isPending ? "Switching…" : "Wrong network: switch to BSC testnet"}
        </button>
      )}
      <span className="font-mono text-xs" title={address}>
        {shortHex(address)}
      </span>
      <button type="button" className="btn btn-sm" onClick={() => disconnect.mutate({})}>
        Disconnect
      </button>
      {switchChain.isError && (
        <p className="w-full text-right text-xs text-danger" role="alert">
          {describeError(switchChain.error, "Could not switch network.")} Switch to BSC testnet in your wallet.
        </p>
      )}
    </div>
  );
}

export function SiteHeader() {
  return (
    <header className="site-header">
      <Link className="brand" href="/" aria-label="Automata">
        <Wordmark />
      </Link>
      <Suspense fallback={null}>
        <ActiveNavLinks />
      </Suspense>
      <WalletControls />
    </header>
  );
}
