"use client";

import { useWriteContract } from "wagmi";
import { ActionStatus } from "@/components/ActionStatus";
import { commissionVaultAbi, SUPPORTED_CHAIN_ID, VAULT } from "@/lib/contracts";
import { useTxAction } from "@/lib/useTxAction";
import type { TabProps } from "./CampaignManager";

/** PRD F10: after the claim deadline the organizer takes back the unspent budget, once. */
export function WithdrawPanel({ id, campaign }: Pick<TabProps, "id" | "campaign">) {
  const { mutateAsync: writeContract } = useWriteContract();
  const action = useTxAction();

  if (campaign.withdrawn) {
    return <p className="text-sm text-muted">The remaining budget has been withdrawn. The campaign is closed.</p>;
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-muted">
        The claim window has closed. Withdraw the unspent budget back to your cUSDCMock balance. The amount stays
        encrypted; this can be done once.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="btn btn-primary"
          disabled={action.busy}
          onClick={() =>
            void action.run((steps) => {
              steps.awaitingSignature();
              return writeContract({
                address: VAULT,
                abi: commissionVaultAbi,
                functionName: "withdrawRemaining",
                args: [id],
                chainId: SUPPORTED_CHAIN_ID,
              });
            }, { log: { kind: "withdrawRemaining", campaignId: id } })
          }
        >
          Withdraw remaining budget
        </button>
        <ActionStatus state={action.state} doneMessage="Withdrawn. Reveal your cUSDCMock balance to check it." />
      </div>
    </div>
  );
}
