"use client";

import { useEffect, useState } from "react";
import type { Address, Hex } from "viem";
import { useReadContract, useReadContracts } from "wagmi";
import { commissionVaultAbi, confidentialTokenAbi, TOKEN, VAULT } from "./contracts";
import { isRevert } from "./errors";

export interface CampaignInfo {
  id: bigint;
  organizer: Address;
  verifier: Address;
  auditor: Address;
  auditorFull: boolean;
  withdrawn: boolean;
  referralDeadline: bigint;
  claimDeadline: bigint;
  lastEpoch: bigint;
}

type CampaignTuple = readonly [Address, Address, Address, boolean, boolean, bigint, bigint, bigint];

function toCampaign(id: bigint, r: CampaignTuple): CampaignInfo {
  const [organizer, verifier, auditor, auditorFull, withdrawn, referralDeadline, claimDeadline, lastEpoch] = r;
  return { id, organizer, verifier, auditor, auditorFull, withdrawn, referralDeadline, claimDeadline, lastEpoch };
}

const vault = { address: VAULT, abi: commissionVaultAbi } as const;

/**
 * Every campaign, read with `campaignCount` and `campaign(id)`. No `getLogs`: the public
 * BSC testnet RPC limits log ranges (BLUEPRINT 7.2).
 */
export function useCampaigns() {
  const count = useReadContract({ ...vault, functionName: "campaignCount" });
  const ids = Array.from({ length: Number(count.data ?? 0n) }, (_, i) => BigInt(i + 1));
  const reads = useReadContracts({
    contracts: ids.map((id) => ({ ...vault, functionName: "campaign", args: [id] }) as const),
    query: { enabled: ids.length > 0 },
  });
  const campaigns =
    reads.data?.flatMap((r, i) => (r.status === "success" ? [toCampaign(ids[i], r.result)] : [])) ?? [];
  return {
    campaigns,
    isLoading: count.isLoading || reads.isLoading,
    error: count.error ?? reads.error,
  };
}

/** Public metadata, encrypted totals and the promoter list of one campaign. */
export function useCampaign(id: bigint) {
  const reads = useReadContracts({
    contracts: [
      { ...vault, functionName: "campaign", args: [id] },
      { ...vault, functionName: "totals", args: [id] },
      { ...vault, functionName: "promotersOf", args: [id] },
    ],
  });
  const [info, totals, promoters] = reads.data ?? [];
  // Only the UnknownCampaign revert means "no such campaign"; an RPC failure is shown as an error.
  const notFound = info?.status === "failure" && isRevert(info.error, "UnknownCampaign");
  const readError = info?.status === "failure" && !notFound ? info.error : undefined;
  return {
    campaign: info?.status === "success" ? toCampaign(id, info.result) : undefined,
    totals:
      totals?.status === "success"
        ? { budget: totals.result[0], funded: totals.result[1], paid: totals.result[2] }
        : undefined,
    promoters: promoters?.status === "success" ? promoters.result : undefined,
    notFound,
    isLoading: reads.isLoading,
    error: reads.error ?? readError ?? null,
  };
}

export interface PromoterHandles {
  rate: Hex;
  pending: Hex;
  paid: Hex;
}

/** Encrypted handles for each promoter, keyed by address. */
export function usePromoterHandles(id: bigint, promoters: readonly Address[] | undefined) {
  const list = promoters ?? [];
  const reads = useReadContracts({
    contracts: list.flatMap(
      (p) =>
        [
          { ...vault, functionName: "rateOf", args: [id, p] },
          { ...vault, functionName: "pendingReferralsOf", args: [id, p] },
          { ...vault, functionName: "paidTo", args: [id, p] },
        ] as const,
    ),
    query: { enabled: list.length > 0 },
  });
  const handles = new Map<Address, PromoterHandles>();
  list.forEach((p, i) => {
    const [rate, pending, paid] = [0, 1, 2].map((k) => reads.data?.[i * 3 + k]);
    if (rate?.status === "success" && pending?.status === "success" && paid?.status === "success") {
      handles.set(p, { rate: rate.result, pending: pending.result, paid: paid.result });
    }
  });
  return { handles, error: reads.error };
}

/** Token decimals read from cUSDCMock itself (AGENTS.md section 8). */
export function useTokenDecimals(): number | undefined {
  const { data } = useReadContract({ address: TOKEN, abi: confidentialTokenAbi, functionName: "decimals" });
  return data === undefined ? undefined : Number(data);
}

/**
 * Current time in Unix seconds, updated every 30 seconds. Starts as `undefined` so nothing
 * time-dependent renders during prerendering, where the clock is not the viewer's.
 */
export function useNowSeconds(): bigint | undefined {
  const [now, setNow] = useState<bigint>();
  useEffect(() => {
    const tick = () => setNow(BigInt(Math.floor(Date.now() / 1000)));
    tick();
    const timer = setInterval(tick, 30_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
