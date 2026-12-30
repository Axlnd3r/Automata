import type { Address } from "viem";

export const MAX_BATCH_IDS = 1000;

export interface VerifiedRegistration {
  id: string;
  promoter: Address;
  createdAt: number;
}

export interface BatchPlan {
  /** One count per promoter, in the order of `promotersOf(id)`; zero for promoters with none. */
  counts: number[];
  /** Registrations included in this batch. */
  includedIds: string[];
  /** Registrations left for a later epoch because of the roster or a batch limit. */
  deferredIds: string[];
}

/**
 * BLUEPRINT 8.3 step 3. Counts verified registrations per promoter in contract order, oldest
 * first, up to `maxPerPromoter`. Registrations for addresses that are not promoters are deferred,
 * never silently dropped.
 */
export function planBatch(
  promoters: readonly Address[],
  verified: readonly VerifiedRegistration[],
  maxPerPromoter: number,
): BatchPlan {
  const index = new Map(promoters.map((p, i) => [p.toLowerCase(), i]));
  const counts = promoters.map(() => 0);
  const includedIds: string[] = [];
  const deferredIds: string[] = [];
  const oldestFirst = [...verified].sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  for (const reg of oldestFirst) {
    const i = index.get(reg.promoter.toLowerCase());
    if (i === undefined || counts[i] >= maxPerPromoter || includedIds.length >= MAX_BATCH_IDS) {
      deferredIds.push(reg.id);
      continue;
    }
    counts[i] += 1;
    includedIds.push(reg.id);
  }
  return { counts, includedIds, deferredIds };
}
