"use client";

import Link from "next/link";
import type { Address } from "viem";
import { RequireWallet } from "@/components/RequireWallet";
import { useCampaigns } from "@/lib/campaign";
import { describeError } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import { CreateCampaignForm } from "./CreateCampaignForm";

function MyCampaigns({ account }: { account: Address }) {
  const { campaigns, isLoading, error } = useCampaigns();
  const mine = campaigns.filter((c) => c.organizer === account || c.verifier === account);

  if (error) return <p className="text-sm text-danger">{describeError(error, "Could not load campaigns.")}</p>;
  if (isLoading) return <p className="text-sm text-muted">Loading campaigns…</p>;
  if (mine.length === 0) {
    return <p className="text-sm text-muted">No campaigns yet. Create one above.</p>;
  }

  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {mine.map((c) => (
        <li key={c.id.toString()} className="card">
          <Link href={`/organizer/${c.id}`} className="font-medium link">
            Campaign #{c.id.toString()}
          </Link>
          <p className="mt-1 text-xs text-muted">
            {c.organizer === account ? "You organize this campaign" : "You verify referrals for this campaign"}
          </p>
          <dl className="mt-2 grid grid-cols-2 gap-1 text-sm">
            <dt className="text-muted">Referrals until</dt>
            <dd>{formatDateTime(c.referralDeadline)}</dd>
            <dt className="text-muted">Claims until</dt>
            <dd>{formatDateTime(c.claimDeadline)}</dd>
            <dt className="text-muted">Last epoch</dt>
            <dd>{c.lastEpoch.toString()}</dd>
          </dl>
        </li>
      ))}
    </ul>
  );
}

export function OrganizerHome() {
  return (
    <main className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Organizer</h1>
        <p className="text-sm text-muted">
          Create a campaign, add promoters with encrypted rates, fund it, and send verified referrals.
        </p>
      </div>
      <RequireWallet>
        {(account) => (
          <>
            <CreateCampaignForm account={account} />
            <section className="flex flex-col gap-3">
              <h2 className="font-medium">Your campaigns</h2>
              <MyCampaigns account={account} />
            </section>
          </>
        )}
      </RequireWallet>
    </main>
  );
}
