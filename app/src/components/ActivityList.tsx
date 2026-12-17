"use client";

import { useQuery } from "@tanstack/react-query";
import { ACTIVITY_LABELS, type Activity } from "@/lib/activity";
import { getJson } from "@/lib/api";
import { txUrl } from "@/lib/contracts";
import { describeError } from "@/lib/errors";
import { formatDateTime, shortHex } from "@/lib/format";

export function useActivity(campaignId: bigint) {
  return useQuery({
    queryKey: ["activity", campaignId.toString()],
    queryFn: () => getJson<{ activity: Activity[] }>(`/api/activity?campaignId=${campaignId}`),
  });
}

/** The campaign's public transaction log: what anyone can find on BscScan, without amounts. */
export function ActivityList({ campaignId }: { campaignId: bigint }) {
  const query = useActivity(campaignId);

  if (query.isError) {
    return <p className="text-sm text-danger">{describeError(query.error, "Could not load the activity log.")}</p>;
  }
  if (!query.data) return <p className="text-sm text-muted">Loading activity…</p>;
  if (query.data.activity.length === 0) return <p className="text-sm text-muted">No transactions logged yet.</p>;

  return (
    <ol className="divide-y divide-line text-sm">
      {query.data.activity.map((a) => (
        <li key={a.txHash} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
          <span>{ACTIVITY_LABELS[a.kind]}</span>
          <span className="flex gap-3 text-muted">
            <time dateTime={new Date(a.at * 1000).toISOString()}>{formatDateTime(BigInt(a.at))}</time>
            <a href={txUrl(a.txHash)} target="_blank" rel="noreferrer" className="link font-mono">
              {shortHex(a.txHash)}
            </a>
          </span>
        </li>
      ))}
    </ol>
  );
}
