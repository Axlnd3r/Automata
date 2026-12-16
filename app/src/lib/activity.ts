import type { Hex } from "viem";
import { postJson } from "./api";

// The public activity log: transaction hashes per campaign, without amounts (BLUEPRINT 8.1).

export const ACTIVITY_KINDS = [
  "createCampaign",
  "addPromoters",
  "shield",
  "fund",
  "recordBatch",
  "claim",
  "grantAuditor",
  "withdrawRemaining",
] as const;

export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

export interface Activity {
  kind: ActivityKind;
  txHash: Hex;
  /** Block timestamp in Unix seconds. */
  at: number;
}

export const ACTIVITY_LABELS: Record<ActivityKind, string> = {
  createCampaign: "Campaign created",
  addPromoters: "Promoters added",
  shield: "Organizer shielded USDCMock (amount public)",
  fund: "Campaign funded",
  recordBatch: "Referral batch recorded",
  claim: "Promoter claimed",
  grantAuditor: "Auditor access granted",
  withdrawRemaining: "Remaining budget withdrawn",
};

export function isActivityKind(value: unknown): value is ActivityKind {
  return typeof value === "string" && (ACTIVITY_KINDS as readonly string[]).includes(value);
}

/** Records a mined transaction in the campaign's public log. The server checks the receipt. */
export async function logActivity(campaignId: bigint, kind: ActivityKind, txHash: Hex): Promise<void> {
  await postJson("/api/activity", { campaignId: campaignId.toString(), kind, txHash });
}
