"use client";

import { useGrantPermit, useHasPermit, useZamaSDK } from "@zama-fhe/react-sdk";
import { NotEntitledError } from "@zama-fhe/sdk";
import { bscTestnet as fheBscTestnet } from "@zama-fhe/sdk/chains";
import { useState } from "react";
import { getAddress, isAddress, parseAbi, type Address, type Hex } from "viem";
import { usePublicClient } from "wagmi";
import { SUPPORTED_CHAIN_ID, TOKEN, VAULT } from "@/lib/contracts";
import { decryptWithRetry } from "@/lib/decrypt";
import { describeError } from "@/lib/errors";
import { usePrivateView } from "@/lib/usePrivateView";

// IACL in @fhevm/solidity/lib/Impl.sol. The ACL address comes from the SDK preset, never hardcoded.
const aclAbi = parseAbi(["function isAllowed(bytes32 handle, address account) view returns (bool)"]);

export interface CheckableValue {
  label: string;
  handle: Hex;
  format: (value: bigint) => string;
}

type Result =
  | { kind: "acl"; allowed: boolean; address: Address }
  | { kind: "decrypted"; text: string }
  | { kind: "refused"; message: string }
  | { kind: "error"; message: string };

/** Lets anyone ask the Zama ACL who may decrypt a value, and try to decrypt it with their own wallet. */
export function AccessCheck({ values }: { values: CheckableValue[] }) {
  const [index, setIndex] = useState(0);
  const [who, setWho] = useState("");
  const selected = values[index] ? index : 0;
  const value = values[selected];
  const { key, account, begin } = usePrivateView(selected, value?.label, value?.handle, who);

  if (!value) return <p className="text-sm text-muted">No encrypted values to check yet.</p>;

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="text-sm">
          <span className="label">Encrypted value</span>
          <select className="input" value={selected} onChange={(e) => setIndex(Number(e.target.value))}>
            {values.map((v, i) => (
              <option key={v.handle + v.label} value={i}>
                {v.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="label">Address to check</span>
          <input className="input font-mono" placeholder="0x…" value={who} onChange={(e) => setWho(e.target.value)} />
        </label>
      </div>
      <CheckActions key={key} value={value} account={account} who={who} setWho={setWho} begin={begin} />
    </div>
  );
}

interface CheckActionsProps {
  value: CheckableValue;
  account: Address | undefined;
  who: string;
  setWho: (address: string) => void;
  begin: () => AbortSignal;
}

function CheckActions({ value, account, who, setWho, begin }: CheckActionsProps) {
  const publicClient = usePublicClient({ chainId: SUPPORTED_CHAIN_ID });
  const sdk = useZamaSDK();
  const permit = useHasPermit({ contractAddresses: [VAULT, TOKEN] }, { enabled: !!account });
  const grant = useGrantPermit();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>();

  async function checkAcl() {
    const target = who.trim();
    if (!publicClient) return;
    if (!isAddress(target)) {
      setResult({ kind: "error", message: "Enter a valid address to check." });
      return;
    }
    const signal = begin();
    setResult(undefined);
    setBusy(true);
    try {
      const address = getAddress(target);
      const allowed = await publicClient.readContract({
        address: fheBscTestnet.aclContractAddress,
        abi: aclAbi,
        functionName: "isAllowed",
        args: [value.handle, address],
      });
      if (!signal.aborted) setResult({ kind: "acl", allowed, address });
    } catch (error) {
      if (signal.aborted) return;
      setResult({ kind: "error", message: describeError(error, "The ACL contract could not be read.") });
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  }

  async function tryDecrypt() {
    if (!account) return;
    const signal = begin();
    setResult(undefined);
    setBusy(true);
    try {
      if (permit.data !== true) await grant.mutateAsync([VAULT, TOKEN]);
      const clear = await decryptWithRetry(sdk, value.handle, VAULT, 3, signal);
      if (signal.aborted) return;
      setResult({ kind: "decrypted", text: value.format(clear) });
    } catch (error) {
      if (signal.aborted) return;
      if (error instanceof NotEntitledError) {
        setResult({ kind: "refused", message: "This account is not entitled to decrypt this value. Check the ACL or switch wallets." });
      } else {
        setResult({ kind: "error", message: "Could not decrypt this value. Check your wallet permit and connection, then try again." });
      }
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {account && (
          <button type="button" className="btn" onClick={() => setWho(account)}>
            Use my address
          </button>
        )}
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void checkAcl()}>
          Ask the ACL contract
        </button>
        {account && (
          <button type="button" className="btn" disabled={busy} onClick={() => void tryDecrypt()}>
            Try to decrypt it with my wallet
          </button>
        )}
      </div>
      {result?.kind === "acl" && (
        <p className={`text-sm ${result.allowed ? "text-accent" : "text-danger"}`} role="status">
          {result.allowed
            ? "Allowed: the ACL lists this address, so the Zama network will decrypt the value for it."
            : "Denied: the ACL does not list this address, so the Zama network refuses to decrypt the value for it."}
        </p>
      )}
      {result?.kind === "decrypted" && (
        <p className="text-sm text-accent" role="status">
          Your wallet is allowed. Decrypted value: {result.text}
        </p>
      )}
      {result?.kind === "refused" && (
        <p className="text-sm text-danger" role="status">
          Refused by the Zama network: {result.message}
        </p>
      )}
      {result?.kind === "error" && (
        <p className="text-sm text-danger" role="alert">
          {result.message}
        </p>
      )}
    </>
  );
}
