import type { Activity } from "./activity";

export interface Inference {
  /** "leak": an observer learns something. "protected": a design choice that stops an inference. */
  kind: "leak" | "protected";
  text: string;
}

interface PublicFacts {
  promoterCount: number;
  lastEpoch: bigint;
  hasAuditor: boolean;
  activity: readonly Activity[];
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * What anyone watching BSC testnet can conclude about one campaign, built only from public data.
 * The wording states limits plainly (AGENTS.md section 4): amounts are hidden, metadata is not.
 */
export function observerInferences({ promoterCount, lastEpoch, hasAuditor, activity }: PublicFacts): Inference[] {
  const count = (kind: Activity["kind"]) => activity.filter((a) => a.kind === kind).length;
  const claims = count("claim");
  const shields = count("shield");
  const fundings = count("fund");
  const result: Inference[] = [
    {
      kind: "leak",
      text: `The organizer, verifier${hasAuditor ? ", auditor" : ""} and all ${plural(promoterCount, "promoter address", "promoter addresses")} are public.`,
    },
    {
      kind: "leak",
      text: `${plural(Number(lastEpoch), "referral batch was", "referral batches were")} recorded; the time of each batch is public.`,
    },
    {
      kind: "leak",
      text: `${plural(claims, "claim was", "claims were")} made, and each claim shows which promoter claimed and when.`,
    },
    {
      kind: "protected",
      text: "A claim looks the same onchain whether it paid in full or paid zero, so a claim does not show that money moved.",
    },
    {
      kind: "protected",
      text: `Every batch gives an encrypted count to all ${plural(promoterCount, "promoter", "promoters")}, so a batch does not show who brought signups.`,
    },
    {
      kind: "protected",
      text: `${plural(fundings, "funding transfer is", "funding transfers are")} encrypted: the budget is not visible from them.`,
    },
  ];
  if (shields > 0) {
    result.push({
      kind: "leak",
      text: `The organizer shielded USDCMock ${plural(shields, "time", "times")}. Shield amounts are public and give an upper bound on what could have been funded.`,
    });
  }
  if (promoterCount > 0 && promoterCount <= 2) {
    result.push({
      kind: "leak",
      text: `With only ${plural(promoterCount, "promoter", "promoters")}, any total that becomes known (for example to an auditor) says a lot about each promoter's share.`,
    });
  }
  return result;
}
