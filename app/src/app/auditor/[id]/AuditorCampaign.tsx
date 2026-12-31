"use client";

import { useParams } from "next/navigation";
import type { Address } from "viem";
import { CampaignSummary } from "@/components/CampaignSummary";
import { ClaimInspector } from "@/components/ClaimInspector";
import { PromoterValues } from "@/components/PromoterValues";
import { RequireWallet } from "@/components/RequireWallet";
import { useCampaign, useTokenDecimals } from "@/lib/campaign";
import { describeError } from "@/lib/errors";
import { parseCampaignId, tokenFormatter } from "@/lib/format";

function Audit({ id, account }: { id: bigint; account: Address }) {
  const { campaign, totals, promoters, notFound, error, isLoading } = useCampaign(id);
  const decimals = useTokenDecimals();

  if (notFound) return <p className="text-sm text-danger">Campaign #{id.toString()} does not exist.</p>;
  if (error) return <p className="text-sm text-danger">{describeError(error, "Could not load the campaign.")}</p>;
  if (isLoading || !campaign || !promoters) return <p className="text-sm text-muted">Loading campaign…</p>;
  if (campaign.auditor !== account) {
    return <p className="text-sm text-muted">This wallet is not the auditor of campaign #{id.toString()}.</p>;
  }

  return (
    <>
      <CampaignSummary
        campaign={campaign}
        promoterCount={promoters.length}
        totals={totals}
        format={tokenFormatter(decimals)}
      />
      <p className="text-sm text-muted">
        Check: total funded minus total paid should equal the remaining budget, until the organizer withdraws what is
        left after the claim deadline.
      </p>
      <ClaimInspector key={id} id={id} />
      <section className="flex flex-col gap-2">
        <h2 className="font-medium">Promoters</h2>
        {campaign.auditorFull ? (
          <PromoterValues id={id} promoters={promoters} decimals={decimals} />
        ) : (
          <p className="text-sm text-muted">
            You have aggregate access: per-promoter rates, referrals and payouts are not shared with you.
          </p>
        )}
      </section>
    </>
  );
}

export function AuditorCampaign() {
  const id = parseCampaignId(useParams<{ id: string }>().id);
  return (
    <main className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">Audit · campaign #{id?.toString() ?? "?"}</h1>
      {id === undefined ? (
        <p className="text-sm text-danger">Campaign IDs are positive whole numbers.</p>
      ) : (
        <RequireWallet>{(account) => <Audit key={id} id={id} account={account} />}</RequireWallet>
      )}
    </main>
  );
}
