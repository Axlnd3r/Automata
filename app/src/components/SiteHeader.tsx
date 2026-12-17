"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { useConnect, useConnection, useDisconnect, useSwitchChain } from "wagmi";
import { injected } from "wagmi/connectors/injected";
import { SUPPORTED_CHAIN_ID } from "@/lib/contracts";
import { describeError } from "@/lib/errors";
import { shortHex } from "@/lib/format";

const LINKS = [
  { href: "/organizer", label: "Organizer" },
  { href: "/promoter", label: "Promoter" },
  { href: "/auditor", label: "Auditor" },
  { href: "/public", label: "Public view" },
] as const;

function NavLinkList({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="Roles" className="flex flex-wrap gap-1">
      {LINKS.map(({ href, label }) => {
        const active = pathname?.startsWith(href) ?? false;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`rounded px-2 py-1 text-sm ${active ? "bg-accent-soft font-medium text-accent" : "text-muted hover:text-fg"}`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

// usePathname reads URL data, so it sits behind Suspense to keep routes prerenderable.
function ActiveNavLinks() {
  return <NavLinkList pathname={usePathname()} />;
}

function WalletControls() {
  const { address, chainId, status } = useConnection();
  const connect = useConnect();
  const disconnect = useDisconnect();
  const switchChain = useSwitchChain();

  if (status !== "connected" || !address) {
    return (
      <div className="flex flex-col items-end gap-1">
        <button
          type="button"
          className="btn btn-primary"
          disabled={connect.isPending || status === "reconnecting"}
          onClick={() => connect.mutate({ connector: injected() })}
        >
          {connect.isPending ? "Connecting…" : "Connect wallet"}
        </button>
        {connect.isError && (
          <p className="max-w-xs text-right text-xs text-danger" role="alert">
            {describeError(connect.error, "Could not connect.")} Install or unlock a browser wallet and try again.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {chainId === SUPPORTED_CHAIN_ID ? (
        <span className="rounded border border-line px-2 py-1 text-xs text-muted">BSC testnet</span>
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
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/" className="font-semibold">
            Automata
          </Link>
          <Suspense fallback={<NavLinkList pathname={null} />}>
            <ActiveNavLinks />
          </Suspense>
        </div>
        <WalletControls />
      </div>
    </header>
  );
}
