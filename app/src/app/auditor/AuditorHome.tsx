"use client";

import Link from "next/link";
import type { Address } from "viem";
import { RoleHome } from "@/components/RoleHome";
import { useCampaigns } from "@/lib/campaign";
import { describeError } from "@/lib/errors";
import { shortHex } from "@/lib/format";

function AuditedCampaigns({ account }: { account: Address }) {
  const { campaigns, isLoading, error } = useCampaigns();
  const mine = campaigns.filter((c) => c.auditor === account);
  if (error) return <p className="text-sm text-danger">{describeError(error, "Could not load campaigns.")}</p>;
  if (isLoading) return <p className="text-sm text-muted">Loading campaigns…</p>;
  if (mine.length === 0) {
    return <p className="text-sm text-muted">No organizer has given this wallet auditor access yet.</p>;
  }
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {mine.map((c) => (
        <li key={c.id.toString()} className="card text-sm">
          <Link href={`/auditor/${c.id}`} className="link font-medium">
            Campaign #{c.id.toString()}
          </Link>
          <p className="mt-1 text-muted">
            {c.auditorFull ? "Full access" : "Aggregate access"} · organizer{" "}
            <span className="font-mono">{shortHex(c.organizer)}</span>
          </p>
        </li>
      ))}
    </ul>
  );
}

export function AuditorHome() {
  return (
    <RoleHome
      role="Auditor"
      description="Check campaign totals against the budget. Full access also lets you see each promoter’s values."
    >
      {(account) => <AuditedCampaigns account={account} />}
    </RoleHome>
  );
}
