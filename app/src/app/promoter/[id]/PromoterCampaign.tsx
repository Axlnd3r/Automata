"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import type { Address } from "viem";
import { useReadContract } from "wagmi";
import { EncryptedValue } from "@/components/EncryptedValue";
import { RequireWallet } from "@/components/RequireWallet";
import { useCampaign, useNowSeconds, usePromoterHandles, useTokenDecimals } from "@/lib/campaign";
import { confidentialTokenAbi, TOKEN } from "@/lib/contracts";
import { describeError } from "@/lib/errors";
import { formatDateTime, parseCampaignId, tokenFormatter } from "@/lib/format";
import { ClaimPanel } from "./ClaimPanel";

const noSubscription = () => () => {};

function ReferralLink({ id, account }: { id: bigint; account: Address }) {
  // The origin is only known in the browser; the server snapshot is empty so prerendering stays stable.
  const origin = useSyncExternalStore(noSubscription, () => window.location.origin, () => "");
  const [copy, setCopy] = useState<string>();
  const link = `${origin}/e/${id}?ref=${account}`;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopy("Copied.");
    } catch {
      setCopy("Copying is blocked in this browser. Select the link and copy it.");
    }
  }

  return (
    <section className="card flex flex-col gap-2">
      <h2 className="font-medium">Your referral link</h2>
      <p className="break-all font-mono text-sm">{origin ? link : "…"}</p>
      <div className="flex items-center gap-3">
        <button type="button" className="btn" disabled={!origin} onClick={() => void copyLink()}>
          Copy link
        </button>
        {copy && <span className="text-xs text-muted">{copy}</span>}
      </div>
    </section>
  );
}

function Campaign({ id, account }: { id: bigint; account: Address }) {
  const { campaign, promoters, notFound, error, isLoading } = useCampaign(id);
  const { handles } = usePromoterHandles(id, promoters?.includes(account) ? [account] : []);
  const decimals = useTokenDecimals();
  const now = useNowSeconds();
  const balance = useReadContract({
    address: TOKEN,
    abi: confidentialTokenAbi,
    functionName: "confidentialBalanceOf",
    args: [account],
  }).data;

  if (notFound) return <p className="text-sm text-danger">Campaign #{id.toString()} does not exist.</p>;
  if (error) return <p className="text-sm text-danger">{describeError(error, "Could not load the campaign.")}</p>;
  if (isLoading || !campaign || !promoters) return <p className="text-sm text-muted">Loading campaign…</p>;
  if (!promoters.includes(account)) {
    return <p className="text-sm text-muted">This wallet is not a promoter in campaign #{id.toString()}.</p>;
  }

  const format = tokenFormatter(decimals);
  const mine = handles.get(account);
  return (
    <>
      <p className="text-sm text-muted">
        Referrals until {formatDateTime(campaign.referralDeadline)} · claims until{" "}
        {formatDateTime(campaign.claimDeadline)}
      </p>
      <ReferralLink id={id} account={account} />
      <section className="card divide-y divide-line">
        <EncryptedValue label="Your rate per signup" handle={mine?.rate} format={format} />
        <EncryptedValue label="Verified referrals not yet paid" handle={mine?.pending} format={(v) => v.toString()} />
        <EncryptedValue label="Paid to you so far" handle={mine?.paid} format={format} />
        <EncryptedValue label="Your cUSDCMock balance" handle={balance} contractAddress={TOKEN} format={format} />
      </section>
      <ClaimPanel
        id={id}
        account={account}
        closed={now !== undefined && now > campaign.claimDeadline}
        format={format}
      />
    </>
  );
}

export function PromoterCampaign() {
  const id = parseCampaignId(useParams<{ id: string }>().id);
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
        <RequireWallet>{(account) => <Campaign key={id} id={id} account={account} />}</RequireWallet>
      )}
    </main>
  );
}
