"use client";

import Link from "next/link";
import type { Address } from "viem";
import { useReadContracts } from "wagmi";
import { RequireWallet } from "@/components/RequireWallet";
import { useCampaigns } from "@/lib/campaign";
import { commissionVaultAbi, VAULT } from "@/lib/contracts";
import { describeError } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";

function MyPromotions({ account }: { account: Address }) {
  const { campaigns, isLoading, error } = useCampaigns();
  const membership = useReadContracts({
    contracts: campaigns.map(
      (c) => ({ address: VAULT, abi: commissionVaultAbi, functionName: "isPromoter", args: [c.id, account] }) as const,
    ),
    query: { enabled: campaigns.length > 0 },
  });
  const mine = campaigns.filter((_, i) => membership.data?.[i]?.result === true);

  if (error || membership.error) {
    return <p className="text-sm text-danger">{describeError(error ?? membership.error, "Could not load campaigns.")}</p>;
  }
  if (isLoading || (campaigns.length > 0 && membership.isLoading)) {
    return <p className="text-sm text-muted">Loading campaigns…</p>;
  }
  if (mine.length === 0) {
    return (
      <p className="text-sm text-muted">
        This wallet is not a promoter in any campaign yet. Ask an organizer to add your address.
      </p>
    );
  }
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {mine.map((c) => (
        <li key={c.id.toString()} className="card">
          <Link href={`/promoter/${c.id}`} className="link font-medium">
            Campaign #{c.id.toString()}
          </Link>
          <dl className="mt-2 grid grid-cols-2 gap-1 text-sm">
            <dt className="text-muted">Referrals until</dt>
            <dd>{formatDateTime(c.referralDeadline)}</dd>
            <dt className="text-muted">Claims until</dt>
            <dd>{formatDateTime(c.claimDeadline)}</dd>
          </dl>
        </li>
      ))}
    </ul>
  );
}

export function PromoterHome() {
  return (
    <main className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Promoter</h1>
        <p className="text-sm text-muted">
          Share your referral link, see your rate and earnings, and claim your commission. Other promoters cannot see
          your numbers.
        </p>
      </div>
      <RequireWallet>{(account) => <MyPromotions account={account} />}</RequireWallet>
    </main>
  );
}
