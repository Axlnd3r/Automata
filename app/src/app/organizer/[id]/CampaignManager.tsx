"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import type { Address } from "viem";
import { CampaignSummary } from "@/components/CampaignSummary";
import { RequireWallet } from "@/components/RequireWallet";
import { useCampaign, useNowSeconds, useTokenDecimals, type CampaignInfo } from "@/lib/campaign";
import { describeError } from "@/lib/errors";
import { parseCampaignId, tokenFormatter } from "@/lib/format";
import { ActivityList } from "@/components/ActivityList";
import { PublicVsPrivate } from "@/components/PublicVsPrivate";
import { AuditorTab } from "./AuditorTab";
import { FundingTab } from "./FundingTab";
import { PromotersTab } from "./PromotersTab";
import { VerifierTab } from "./VerifierTab";

export interface TabProps {
  id: bigint;
  campaign: CampaignInfo;
  promoters: readonly Address[];
  account: Address;
  decimals: number | undefined;
  now: bigint | undefined;
}

function ActivityTab({ id }: TabProps) {
  return <ActivityList campaignId={id} />;
}

const TABS = [
  { key: "promoters", label: "Promoters", Component: PromotersTab, organizerOnly: true },
  { key: "funding", label: "Funding", Component: FundingTab, organizerOnly: true },
  { key: "verifier", label: "Verifier", Component: VerifierTab, organizerOnly: false },
  { key: "auditor", label: "Auditor", Component: AuditorTab, organizerOnly: true },
  { key: "activity", label: "Activity", Component: ActivityTab, organizerOnly: false },
] as const;

type TabKey = (typeof TABS)[number]["key"];

function Manager({ id, account }: { id: bigint; account: Address }) {
  const { campaign, totals, promoters, notFound, isLoading, error } = useCampaign(id);
  const decimals = useTokenDecimals();
  const now = useNowSeconds();
  const [tab, setTab] = useState<TabKey>();

  if (notFound) return <p className="text-sm text-danger">Campaign #{id.toString()} does not exist.</p>;
  if (error) return <p className="text-sm text-danger">{describeError(error, "Could not load the campaign.")}</p>;
  if (isLoading || !campaign || !promoters) return <p className="text-sm text-muted">Loading campaign…</p>;

  const isOrganizer = campaign.organizer === account;
  const isVerifier = campaign.verifier === account;
  const format = tokenFormatter(decimals);

  if (!isOrganizer && !isVerifier) {
    return (
      <>
        <CampaignSummary campaign={campaign} promoterCount={promoters.length} />
        <p className="text-sm text-muted">
          Only the organizer can manage this campaign. See the{" "}
          <Link href={`/public/${id}`} className="link">
            public view
          </Link>
          .
        </p>
      </>
    );
  }

  const tabs = TABS.filter((t) => isOrganizer || !t.organizerOnly);
  const active = tabs.find((t) => t.key === tab) ?? tabs[0];
  const props: TabProps = { id, campaign, promoters, account, decimals, now };

  return (
    <>
      <CampaignSummary campaign={campaign} promoterCount={promoters.length} />
      {isOrganizer && (
        <PublicVsPrivate
          rows={[
            { label: "Remaining budget", handle: totals?.budget, format },
            { label: "Total funded", handle: totals?.funded, format },
            { label: "Total paid", handle: totals?.paid, format },
          ]}
        />
      )}
      <div role="tablist" aria-label="Campaign sections" className="flex flex-wrap gap-1 border-b border-line">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={t.key === active.key}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${t.key === active.key ? "border-accent font-medium text-accent" : "border-transparent text-muted hover:text-fg"}`}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel">
        <active.Component {...props} />
      </div>
    </>
  );
}

export function CampaignManager() {
  const params = useParams<{ id: string }>();
  const id = parseCampaignId(params.id);
  return (
    <main className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-xl font-semibold">Campaign #{id?.toString() ?? "?"}</h1>
        {id !== undefined && (
          <Link href={`/public/${id}`} className="link text-sm">
            Public view
          </Link>
        )}
      </div>
      {id === undefined ? (
        <p className="text-sm text-danger">Campaign IDs are positive whole numbers.</p>
      ) : (
        <RequireWallet>{(account) => <Manager key={id} id={id} account={account} />}</RequireWallet>
      )}
    </main>
  );
}
