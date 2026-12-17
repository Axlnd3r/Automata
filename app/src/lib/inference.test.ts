import { describe, expect, it } from "vitest";
import type { Activity } from "./activity";
import { observerInferences } from "./inference";

const tx = (n: number) => `0x${n.toString(16).padStart(64, "0")}` as const;
const act = (kind: Activity["kind"], n: number): Activity => ({ kind, txHash: tx(n), at: n });

describe("observerInferences", () => {
  it("counts batches, claims and promoters from public data", () => {
    const texts = observerInferences({
      promoterCount: 5,
      lastEpoch: 2n,
      hasAuditor: true,
      activity: [act("claim", 1), act("claim", 2), act("fund", 3)],
    }).map((i) => i.text);
    expect(texts).toContain("The organizer, verifier, auditor and all 5 promoter addresses are public.");
    expect(texts).toContain("2 referral batches were recorded; the time of each batch is public.");
    expect(texts).toContain("2 claims were made, and each claim shows which promoter claimed and when.");
  });

  it("flags public shield amounts only when the organizer shielded", () => {
    const without = observerInferences({ promoterCount: 5, lastEpoch: 0n, hasAuditor: false, activity: [] });
    expect(without.some((i) => i.text.includes("shielded"))).toBe(false);
    const withShield = observerInferences({
      promoterCount: 5,
      lastEpoch: 0n,
      hasAuditor: false,
      activity: [act("shield", 1)],
    });
    expect(withShield.find((i) => i.text.includes("shielded"))?.kind).toBe("leak");
  });

  it("warns when a campaign has one or two promoters", () => {
    const small = observerInferences({ promoterCount: 1, lastEpoch: 1n, hasAuditor: false, activity: [] });
    expect(small.some((i) => i.text.startsWith("With only 1 promoter,"))).toBe(true);
    const large = observerInferences({ promoterCount: 3, lastEpoch: 1n, hasAuditor: false, activity: [] });
    expect(large.some((i) => i.text.startsWith("With only"))).toBe(false);
  });

  it("never claims more than amount confidentiality", () => {
    const all = observerInferences({ promoterCount: 3, lastEpoch: 1n, hasAuditor: false, activity: [] });
    for (const { text } of all) expect(text).not.toMatch(/anonymous|untraceable|fully private/i);
  });
});
