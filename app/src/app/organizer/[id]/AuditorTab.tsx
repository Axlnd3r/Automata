"use client";

import { useState, type FormEvent } from "react";
import { getAddress, isAddress, zeroAddress } from "viem";
import { useWriteContract } from "wagmi";
import { ActionStatus } from "@/components/ActionStatus";
import { commissionVaultAbi, SUPPORTED_CHAIN_ID, VAULT } from "@/lib/contracts";
import { shortHex } from "@/lib/format";
import { useTxAction } from "@/lib/useTxAction";
import type { TabProps } from "./CampaignManager";

export function AuditorTab({ id, campaign }: TabProps) {
  const { mutateAsync: writeContract } = useWriteContract();
  const action = useTxAction();
  const [error, setError] = useState<string>();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const auditorText = String(form.get("auditor") ?? "").trim();
    if (!isAddress(auditorText)) {
      setError("Enter a valid auditor address.");
      return;
    }
    if (form.get("understood") !== "on") {
      setError("Confirm that you understand access cannot be revoked.");
      return;
    }
    setError(undefined);
    const auditor = getAddress(auditorText);
    const full = form.get("scope") === "full";
    await action.run((steps) => {
      steps.awaitingSignature();
      return writeContract({
        address: VAULT,
        abi: commissionVaultAbi,
        functionName: "grantAuditor",
        args: [id, auditor, full],
        chainId: SUPPORTED_CHAIN_ID,
      });
    }, { log: { kind: "grantAuditor", campaignId: id } });
  }

  return (
    <form onSubmit={(e) => void onSubmit(e)} className="card flex flex-col gap-3">
      <h2 className="font-medium">Auditor access</h2>
      <p className="text-sm text-muted">
        {campaign.auditor === zeroAddress
          ? "No auditor yet."
          : `Current auditor: ${shortHex(campaign.auditor)} with ${campaign.auditorFull ? "full" : "aggregate"} access.`}
      </p>
      <div>
        <label className="label" htmlFor="auditor">
          Auditor address
        </label>
        <input id="auditor" name="auditor" className="input font-mono" placeholder="0x…" />
      </div>
      <fieldset className="flex flex-col gap-1 text-sm">
        <legend className="label">Scope</legend>
        <label className="flex items-start gap-2">
          <input type="radio" name="scope" value="aggregate" defaultChecked />
          <span>
            <strong>Aggregate</strong>: remaining budget, total funded and total paid.
          </span>
        </label>
        <label className="flex items-start gap-2">
          <input type="radio" name="scope" value="full" />
          <span>
            <strong>Full</strong>: the totals plus every promoter&apos;s rate, unpaid referrals and payouts.
          </span>
        </label>
      </fieldset>
      <label className="flex items-start gap-2 text-sm text-warning">
        <input type="checkbox" name="understood" />
        <span>
          I understand that access cannot be revoked. If I replace this auditor later, they keep access to every value
          shared with them before.
        </span>
      </label>
      {error && (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn btn-primary" disabled={action.busy}>
          Grant access
        </button>
        <ActionStatus state={action.state} doneMessage="Auditor access granted." />
      </div>
    </form>
  );
}
