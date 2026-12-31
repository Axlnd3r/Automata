"use client";

import { useParams } from "next/navigation";
import { zeroAddress, type Hex } from "viem";
import { AccessCheck, type CheckableValue } from "@/components/AccessCheck";
import { ActivityList, useActivity } from "@/components/ActivityList";
import { CampaignSummary } from "@/components/CampaignSummary";
import { ClaimInspector } from "@/components/ClaimInspector";
import { useCampaign, usePromoterHandles, useTokenDecimals } from "@/lib/campaign";
import { describeError } from "@/lib/errors";
import { parseCampaignId, shortHex, tokenFormatter } from "@/lib/format";
import { observerInferences } from "@/lib/inference";

function HandleRow({ label, handle }: { label: string; handle: Hex | undefined }) {
  return (
    <li className="flex flex-wrap justify-between gap-2 py-1">
      <span className="text-muted">{label}</span>
      <span className="font-mono" title={handle}>
        {handle ? shortHex(handle) : "…"}
      </span>
    </li>
  );
}

function Campaign({ id }: { id: bigint }) {
  const { campaign, totals, promoters, notFound, error, isLoading } = useCampaign(id);
  const { handles } = usePromoterHandles(id, promoters);
  const activity = useActivity(id);
  const format = tokenFormatter(useTokenDecimals());

  if (notFound) return <p className="text-sm text-danger">Campaign #{id.toString()} does not exist.</p>;
  if (error) return (
    <>
      <p className="text-sm text-danger">{describeError(error, "Could not load the campaign.")}</p>
      <ClaimInspector key={id} id={id} />
    </>
  );
  if (isLoading || !campaign || !promoters) return <p className="text-sm text-muted">Loading campaign…</p>;

  const count = (v: bigint) => v.toString();
  const checkable: CheckableValue[] = [
    ...(totals ? [{ label: "Campaign remaining budget", handle: totals.budget, format }] : []),
    ...promoters.flatMap((p) => {
      const h = handles.get(p);
      return h
        ? [
            { label: `Rate of promoter ${shortHex(p)}`, handle: h.rate, format },
            { label: `Unpaid referrals of ${shortHex(p)}`, handle: h.pending, format: count },
            { label: `Paid to ${shortHex(p)}`, handle: h.paid, format },
          ]
        : [];
    }),
  ];
  const inferences = observerInferences({
    promoterCount: promoters.length,
    lastEpoch: campaign.lastEpoch,
    hasAuditor: campaign.auditor !== zeroAddress,
    activity: activity.data?.activity ?? [],
  });

  return (
    <>
      <CampaignSummary campaign={campaign} promoterCount={promoters.length} />
      <ClaimInspector key={id} id={id} />

      <section className="card text-sm">
        <h2 className="font-medium">Encrypted values as stored onchain</h2>
        <p className="mt-1 text-xs text-muted">
          Each value is a 32-byte handle that points to a ciphertext. A handle says nothing about the number behind it:
          two different handles can hold the same value.
        </p>
        <ul className="mt-2 divide-y divide-line">
          <HandleRow label="Remaining budget" handle={totals?.budget} />
          <HandleRow label="Total funded" handle={totals?.funded} />
          <HandleRow label="Total paid" handle={totals?.paid} />
          {promoters.map((p) => (
            <HandleRow key={p} label={`Rate of ${shortHex(p)}`} handle={handles.get(p)?.rate} />
          ))}
        </ul>
      </section>

      <section className="card text-sm">
        <h2 className="font-medium">What an observer can and cannot learn</h2>
        {activity.isError && (
          <p className="mt-1 text-xs text-warning">
            The activity log is unavailable ({describeError(activity.error, "unknown error")}), so claim and shield
            counts below may be incomplete.
          </p>
        )}
        <ul className="mt-2 flex flex-col gap-2">
          {inferences.map((i) => (
            <li key={i.text} className="flex gap-2">
              <span className={`shrink-0 font-medium ${i.kind === "leak" ? "text-warning" : "text-accent"}`}>
                {i.kind === "leak" ? "Visible" : "Hidden"}
              </span>
              <span>{i.text}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="card flex flex-col gap-2">
        <h2 className="font-medium">Try to read an encrypted value</h2>
        <p className="text-sm text-muted">
          Pick a value and an address. The Zama ACL contract on BSC testnet answers whether that address may decrypt
          it. Rates are shared only with the organizer, that promoter and a full-scope auditor.
        </p>
        <AccessCheck key={id} values={checkable} />
      </section>

      <section className="card">
        <h2 className="font-medium">Transactions</h2>
        <ActivityList campaignId={id} />
      </section>
    </>
  );
}

export function PublicCampaign() {
  const id = parseCampaignId(useParams<{ id: string }>().id);
  return (
    <main className="grid gap-4 lg:grid-cols-2 lg:gap-x-16 items-start">
      <div className="lg:col-span-2">
        <h1 className="text-balance">Public view · campaign #{id?.toString() ?? "?"}</h1>
        <p className="text-sm font-medium">Amounts are encrypted. Addresses and timing are public.</p>
        <p className="text-sm text-muted">This page shows exactly what anyone can read from BSC testnet. No wallet needed.</p>
      </div>
      {id === undefined ? (
        <p className="text-sm text-danger">Campaign IDs are positive whole numbers.</p>
      ) : (
        <Campaign id={id} />
      )}
    </main>
  );
}
