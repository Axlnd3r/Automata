"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { getAddress, isAddress, parseEventLogs, type Address, type TransactionReceipt } from "viem";
import { useWriteContract } from "wagmi";
import { ActionStatus } from "@/components/ActionStatus";
import { commissionVaultAbi, SUPPORTED_CHAIN_ID, VAULT } from "@/lib/contracts";
import { parseDateTimeLocal } from "@/lib/format";
import { useTxAction } from "@/lib/useTxAction";

interface ValidCampaign {
  verifier: Address;
  referralDeadline: bigint;
  claimDeadline: bigint;
}

function validate(account: Address, verifierInput: string, referral: string, claim: string): ValidCampaign | string {
  const verifierText = verifierInput.trim();
  if (verifierText && !isAddress(verifierText)) return "The verifier address is not a valid address.";
  let referralDeadline: bigint;
  let claimDeadline: bigint;
  try {
    referralDeadline = parseDateTimeLocal(referral);
    claimDeadline = parseDateTimeLocal(claim);
  } catch {
    return "Pick both deadlines.";
  }
  if (referralDeadline * 1000n <= BigInt(Date.now())) return "The referral deadline must be in the future.";
  if (claimDeadline <= referralDeadline) return "The claim deadline must be after the referral deadline.";
  return { verifier: verifierText ? getAddress(verifierText) : account, referralDeadline, claimDeadline };
}

function createdId(receipt: TransactionReceipt): bigint | undefined {
  const [created] = parseEventLogs({ abi: commissionVaultAbi, logs: receipt.logs, eventName: "CampaignCreated" });
  return created?.args.id;
}

export function CreateCampaignForm({ account }: { account: Address }) {
  const router = useRouter();
  const { mutateAsync: writeContract } = useWriteContract();
  const action = useTxAction();
  const [formError, setFormError] = useState<string>();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = validate(
      account,
      String(form.get("verifier") ?? ""),
      String(form.get("referralDeadline") ?? ""),
      String(form.get("claimDeadline") ?? ""),
    );
    if (typeof result === "string") {
      setFormError(result);
      return;
    }
    setFormError(undefined);
    await action.run(
      (steps) => {
        steps.awaitingSignature();
        return writeContract({
          address: VAULT,
          abi: commissionVaultAbi,
          functionName: "createCampaign",
          args: [result.verifier, result.referralDeadline, result.claimDeadline],
          chainId: SUPPORTED_CHAIN_ID,
        });
      },
      {
        log: { kind: "createCampaign", campaignId: createdId },
        onConfirmed: (receipt) => {
          const id = createdId(receipt);
          if (id !== undefined) router.push(`/organizer/${id}`);
        },
      },
    );
  }

  return (
    <form onSubmit={(e) => void onSubmit(e)} className="card flex flex-col gap-3">
      <h2 className="font-medium">New campaign</h2>
      <div>
        <label className="label" htmlFor="verifier">
          Verifier address
        </label>
        <input id="verifier" name="verifier" className="input font-mono" placeholder={`${account} (you)`} />
        <p className="mt-1 text-xs text-muted">
          The verifier records verified referrals. Leave empty to verify them yourself.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="referralDeadline">
            Referrals accepted until
          </label>
          <input id="referralDeadline" name="referralDeadline" type="datetime-local" className="input" required />
        </div>
        <div>
          <label className="label" htmlFor="claimDeadline">
            Claims accepted until
          </label>
          <input id="claimDeadline" name="claimDeadline" type="datetime-local" className="input" required />
        </div>
      </div>
      <p className="text-xs text-muted">
        Campaign addresses and deadlines are public. After the claim deadline you can withdraw the unspent budget.
      </p>
      {formError && (
        <p className="text-sm text-danger" role="alert">
          {formError}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn btn-primary" disabled={action.busy}>
          Create campaign
        </button>
        <ActionStatus state={action.state} doneMessage="Campaign created. Opening it…" />
      </div>
    </form>
  );
}
