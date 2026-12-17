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
        <p className="text-sm text-muted">Every campaign in the vault, as anyone can read it from BSC testnet.</p>
      </div>
      {error ? (
        <p className="text-sm text-danger">{describeError(error, "Could not load campaigns.")}</p>
      ) : isLoading ? (
        <p className="text-sm text-muted">Loading campaigns…</p>
      ) : campaigns.length === 0 ? (
        <p className="text-sm text-muted">No campaigns yet.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {[...campaigns].reverse().map((c) => (
            <li key={c.id.toString()} className="card text-sm">
              <Link href={`/public/${c.id}`} className="link font-medium">
                Campaign #{c.id.toString()}
              </Link>
              <p className="mt-1 text-muted">
                Organizer <span className="font-mono">{shortHex(c.organizer)}</span> · claims until{" "}
                {formatDateTime(c.claimDeadline)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
