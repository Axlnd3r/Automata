"use client";

import { useGrantPermit, useHasPermit, useZamaSDK } from "@zama-fhe/react-sdk";
import { useState } from "react";
import type { Address } from "viem";
import { usePublicClient, useWriteContract } from "wagmi";
import { ActionStatus } from "@/components/ActionStatus";
import { claimMessage, claimOutcome } from "@/lib/claim";
import { commissionVaultAbi, SUPPORTED_CHAIN_ID, TOKEN, VAULT } from "@/lib/contracts";
import { decryptWithRetry } from "@/lib/decrypt";
import { describeError } from "@/lib/errors";
import { useTxAction } from "@/lib/useTxAction";

type Step =
  | { phase: "idle" }
  | { phase: "preparing" }
  | { phase: "decrypting" }
  | { phase: "result"; message: string; paid: boolean }
  | { phase: "error"; message: string };

interface ClaimPanelProps {
  id: bigint;
  account: Address;
  closed: boolean;
  format: (amount: bigint) => string;
}

export function ClaimPanel({ id, account, closed, format }: ClaimPanelProps) {
  const sdk = useZamaSDK();
  const publicClient = usePublicClient();
  const permit = useHasPermit({ contractAddresses: [VAULT, TOKEN] });
  const grant = useGrantPermit();
  const { mutateAsync: writeContract } = useWriteContract();
  const action = useTxAction();
  const [step, setStep] = useState<Step>({ phase: "idle" });

  async function claim() {
    if (!publicClient) return;
    const readPaid = () =>
      publicClient.readContract({ address: VAULT, abi: commissionVaultAbi, functionName: "paidTo", args: [id, account] });

    setStep({ phase: "preparing" });
    let pendingBefore: bigint;
    let paidBefore: bigint;
    try {
      if (permit.data !== true) await grant.mutateAsync([VAULT, TOKEN]);
      const pendingHandle = await publicClient.readContract({
        address: VAULT,
        abi: commissionVaultAbi,
        functionName: "pendingReferralsOf",
        args: [id, account],
      });
      [pendingBefore, paidBefore] = await Promise.all([
        decryptWithRetry(sdk, pendingHandle, VAULT, 3),
        decryptWithRetry(sdk, await readPaid(), VAULT, 3),
      ]);
    } catch (error) {
      setStep({ phase: "error", message: describeError(error, "Could not read your values before claiming.") });
      return;
    }

    setStep({ phase: "idle" });
    const receipt = await action.run((steps) => {
      steps.awaitingSignature();
      return writeContract({
        address: VAULT,
        abi: commissionVaultAbi,
        functionName: "claim",
        args: [id],
        chainId: SUPPORTED_CHAIN_ID,
      });
    }, { log: { kind: "claim", campaignId: id } });
    if (!receipt) return;

    setStep({ phase: "decrypting" });
    try {
      const paidAfter = await decryptWithRetry(sdk, await readPaid(), VAULT);
      const outcome = claimOutcome({ pendingBefore, paidBefore, paidAfter });
      setStep({ phase: "result", message: claimMessage(outcome, format), paid: outcome.kind === "paid" });
    } catch (error) {
      setStep({
        phase: "error",
        message: `The claim is onchain, but its result could not be decrypted yet. ${describeError(error, "")}`,
      });
    }
  }

  if (closed) return <p className="text-sm text-muted">The claim window has closed.</p>;

  return (
    <section className="card flex flex-col gap-2">
      <h2 className="font-medium">Claim your commission</h2>
      <p className="text-sm text-muted">
        The contract multiplies your encrypted rate by your encrypted verified referrals and pays in full if the
        encrypted budget covers it. Otherwise it pays nothing and keeps your referrals for later.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="btn btn-primary"
          disabled={action.busy || step.phase === "preparing" || step.phase === "decrypting"}
          onClick={() => void claim()}
        >
          Claim
        </button>
        {step.phase === "preparing" && (
          <span className="text-sm text-muted">Reading your current values (sign the permit if asked)…</span>
        )}
        <ActionStatus state={action.state} doneMessage="Claim mined." />
      </div>
      {step.phase === "decrypting" && <p className="text-sm text-muted">Waiting for decryption of the result…</p>}
      {step.phase === "result" && (
        <p className={`text-sm ${step.paid ? "text-accent" : "text-warning"}`} role="status">
          {step.message}
        </p>
      )}
      {step.phase === "error" && (
        <p className="text-sm text-danger" role="alert">
          {step.message}
        </p>
      )}
    </section>
  );
}
