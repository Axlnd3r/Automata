"use client";

import { zeroAddress, type Hex } from "viem";
import { EncryptedValue } from "@/components/EncryptedValue";
import { addressUrl } from "@/lib/contracts";
import type { CampaignInfo } from "@/lib/campaign";
import { formatDateTime, shortHex } from "@/lib/format";

function AddressCell({ address }: { address: string }) {
  if (address === zeroAddress) return <span className="text-muted">None</span>;
  return (
    <a href={addressUrl(address)} target="_blank" rel="noreferrer" className="link font-mono" title={address}>
      {shortHex(address)}
    </a>
  );
}

interface CampaignSummaryProps {
  campaign: CampaignInfo;
  promoterCount: number | undefined;
  /** Encrypted totals with Reveal buttons; omit to show public metadata only. */
  totals?: { budget: Hex; funded: Hex; paid: Hex };
  format?: (amount: bigint) => string;
}

export function CampaignSummary({ campaign, promoterCount, totals, format }: CampaignSummaryProps) {
  return (
    <section className={totals && format ? "card grid gap-4 sm:grid-cols-2" : "card"}>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-muted">Organizer</dt>
        <dd>
          <AddressCell address={campaign.organizer} />
        </dd>
        <dt className="text-muted">Verifier</dt>
        <dd>
          <AddressCell address={campaign.verifier} />
        </dd>
        <dt className="text-muted">Auditor</dt>
        <dd>
          <AddressCell address={campaign.auditor} />
          {campaign.auditor !== zeroAddress && (
            <span className="text-muted"> ({campaign.auditorFull ? "full" : "aggregate"})</span>
          )}
        </dd>
        <dt className="text-muted">Referrals until</dt>
        <dd>{formatDateTime(campaign.referralDeadline)}</dd>
        <dt className="text-muted">Claims until</dt>
        <dd>{formatDateTime(campaign.claimDeadline)}</dd>
        <dt className="text-muted">Promoters</dt>
        <dd>{promoterCount ?? "…"}</dd>
        <dt className="text-muted">Last epoch</dt>
        <dd>{campaign.lastEpoch.toString()}</dd>
      </dl>
      {totals && format && (
        <div className="divide-y divide-line">
          <EncryptedValue label="Remaining budget" handle={totals.budget} format={format} />
          <EncryptedValue label="Total funded" handle={totals.funded} format={format} />
          <EncryptedValue label="Total paid" handle={totals.paid} format={format} />
        </div>
      )}
    </section>
  );
}
