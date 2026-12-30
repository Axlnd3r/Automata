"use client";

import { useDecryptValues, useGrantPermit, useHasPermit } from "@zama-fhe/react-sdk";
import type { ClearValue } from "@zama-fhe/sdk";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useLayoutEffect, useState } from "react";
import type { Address, Hex } from "viem";
import { TOKEN, VAULT } from "@/lib/contracts";
import { describeError } from "@/lib/errors";
import { isZeroHandle, shortHex } from "@/lib/format";
import { usePrivateView } from "@/lib/usePrivateView";

// One permit covers every value the app shows, so revealing a second value needs no new signature.
const PERMIT_CONTRACTS: Address[] = [VAULT, TOKEN];

// A mined receipt does not mean the coprocessor has finished: retry for about a minute.
const DECRYPT_RETRIES = 8;
const retryDelay = (attempt: number) => Math.min(1_500 * 2 ** attempt, 12_000);

interface EncryptedValueProps {
  label: string;
  handle: Hex | undefined;
  /** Contract that holds the handle: the vault for campaign values, the token for balances. */
  contractAddress?: Address;
  format: (value: bigint) => string;
}

function toBigInt(value: ClearValue): bigint | undefined {
  if (typeof value === "bigint") return value;
  if (typeof value === "number" || typeof value === "string") return BigInt(value);
  return undefined;
}

export function EncryptedValue(props: EncryptedValueProps) {
  const { key, account } = usePrivateView(props.label, props.contractAddress ?? VAULT, props.handle);
  return <RevealRow key={key} {...props} connected={!!account} />;
}

function RevealRow({
  label,
  handle,
  contractAddress = VAULT,
  format,
  connected,
}: EncryptedValueProps & { connected: boolean }) {
  const permit = useHasPermit({ contractAddresses: PERMIT_CONTRACTS }, { enabled: connected });
  const grant = useGrantPermit();
  // The SDK hashes by signer and handle. A new click must never join a previous in-flight query.
  const [client, setClient] = useState<QueryClient>();
  useLayoutEffect(() => () => client?.clear(), [client]);

  function reveal() {
    const open = () => setClient(new QueryClient());
    if (permit.data === true) open();
    else grant.mutate(PERMIT_CONTRACTS, { onSuccess: open });
  }

  let body: React.ReactNode;
  if (handle === undefined) {
    body = <span className="text-muted">Loading…</span>;
  } else if (isZeroHandle(handle)) {
    body = <span className="text-muted">No value yet</span>;
  } else if (grant.isPending) {
    body = <span className="text-muted">Waiting for signature…</span>;
  } else if (connected && client && permit.data === true) {
    body = (
      <QueryClientProvider client={client}>
        <DecryptedAmount handle={handle} contractAddress={contractAddress} format={format} />
      </QueryClientProvider>
    );
  } else {
    body = (
      <span className="flex items-center gap-2">
        <LockIcon />
        <span className="text-muted">Encrypted</span>
        <button
          type="button"
          className="btn btn-sm"
          disabled={!connected}
          title={connected ? undefined : "Connect a wallet on BSC testnet to reveal"}
          onClick={reveal}
        >
          Reveal
        </button>
      </span>
    );
  }

  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2">
      <span className="text-sm text-muted">{label}</span>
      <span className="text-sm">{body}</span>
      {grant.isError && (
        <p className="w-full text-sm text-danger" role="alert">
          {describeError(grant.error, "The permit was not signed.")}
        </p>
      )}
      {handle && !isZeroHandle(handle) && (
        <span className="w-full font-mono text-xs text-muted" title={handle}>
          handle {shortHex(handle)}
        </span>
      )}
    </div>
  );
}

function DecryptedAmount({
  handle,
  contractAddress,
  format,
}: {
  handle: Hex;
  contractAddress: Address;
  format: (value: bigint) => string;
}) {
  const decrypt = useDecryptValues([{ encryptedValue: handle, contractAddress }], {
    enabled: true,
    gcTime: 0,
    retry: DECRYPT_RETRIES,
    retryDelay,
  });
  const clear = decrypt.data && toBigInt(decrypt.data[handle]);
  if (clear !== undefined) return <span className="font-medium tabular-nums">{format(clear)}</span>;
  if (decrypt.isError) {
    return (
      <span className="text-danger" role="alert">
        {describeError(decrypt.error, "Decryption failed.")}{" "}
        <button type="button" className="link" onClick={() => void decrypt.refetch()}>
          Retry
        </button>
      </span>
    );
  }
  return <span className="text-muted">Waiting for decryption…</span>;
}

function LockIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" fill="currentColor" className="text-muted">
      <path d="M8 1a3.5 3.5 0 0 0-3.5 3.5V6H4a1.5 1.5 0 0 0-1.5 1.5v6A1.5 1.5 0 0 0 4 15h8a1.5 1.5 0 0 0 1.5-1.5v-6A1.5 1.5 0 0 0 12 6h-.5V4.5A3.5 3.5 0 0 0 8 1Zm2 5H6V4.5a2 2 0 1 1 4 0V6Z" />
    </svg>
  );
}
