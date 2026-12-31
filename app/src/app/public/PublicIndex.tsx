"use client";

import Link from "next/link";
import { useCampaigns } from "@/lib/campaign";
import { describeError } from "@/lib/errors";
import { formatDateTime, shortHex } from "@/lib/format";

export function PublicIndex() {
  const { campaigns, isLoading, error } = useCampaigns();
  return (
    <main className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">Public view</h1>
        <p className="text-sm font-medium">Amounts are encrypted. Addresses and timing are public.</p>
        <p className="mt-1">Explore campaigns on BSC testnet without a wallet.</p>
      </div>
      {error ? (
        <p className="text-sm text-danger">{describeError(error, "Could not load campaigns.")}</p>
      ) : isLoading ? (
        <p className="text-sm text-muted">Loading campaigns…</p>
      ) : campaigns.length === 0 ? (
        <p className="text-sm text-muted">No campaigns yet.</p>
      ) : (
        <ul className="campaigns" aria-label="Public campaigns">
          {[...campaigns].reverse().map((c) => (
            <li key={c.id.toString()}>
              <Link href={`/public/${c.id}`} className="link">
                Campaign #{c.id.toString()}
              </Link>
              <dl>
                <div>
                  <dt className="telemetry">Organizer</dt>
                  <dd className="font-mono" title={c.organizer}>
                    {shortHex(c.organizer)}
                  </dd>
                </div>
                <div>
                  <dt className="telemetry">Last epoch</dt>
                  <dd>{c.lastEpoch.toString()}</dd>
                </div>
                <div>
                  <dt className="telemetry">Referrals until</dt>
                  <dd>{formatDateTime(c.referralDeadline)}</dd>
                </div>
                <div>
                  <dt className="telemetry">Claims until</dt>
                  <dd>{formatDateTime(c.claimDeadline)}</dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
