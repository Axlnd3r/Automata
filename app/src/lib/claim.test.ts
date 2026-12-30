import { describe, expect, it } from "vitest";
import { claimMessage, claimOutcome } from "./claim";
import { tokenFormatter } from "./format";

const format = tokenFormatter(6);

describe("claimOutcome", () => {
  it("reports the amount paid when paidTo grew", () => {
    const outcome = claimOutcome({ pendingBefore: 5n, paidBefore: 4_000_000n, paidAfter: 14_000_000n });
    expect(outcome).toEqual({ kind: "paid", amount: 10_000_000n });
    expect(claimMessage(outcome, format)).toBe("Paid 10.00 cUSDCMock.");
  });

  it("reports a short budget when referrals were pending but nothing was paid", () => {
    const outcome = claimOutcome({ pendingBefore: 3n, pendingAfter: 3n, paidBefore: 0n, paidAfter: 0n });
    expect(claimMessage(outcome, format)).toBe(
      "The campaign budget can't cover this claim yet. Nothing was paid and your referrals are still pending.",
    );
  });

  it("Q4 preserves the last base unit even near the euint64 limit", () => {
    const paidAfter = (1n << 64n) - 1n;
    const outcome = claimOutcome({ pendingBefore: 1n, paidBefore: paidAfter - 1n, paidAfter });
    expect(claimMessage(outcome, format)).toBe("Paid 0.000001 cUSDCMock.");
  });

  it("Q5 distinguishes a cleared zero-rate referral from a short budget", () => {
    const outcome = claimOutcome({ pendingBefore: 1n, pendingAfter: 0n, paidBefore: 0n, paidAfter: 0n });
    expect(outcome.kind).toBe("cleared");
    expect(claimMessage(outcome, format)).toBe("Your pending referrals were cleared. Nothing was paid.");
  });

  it("does not infer a budget shortage without a consistent post-claim snapshot", () => {
    const previous = { pendingBefore: 2n, paidBefore: 5n, paidAfter: 5n };
    expect(claimOutcome(previous).kind).toBe("unconfirmed");
    expect(claimOutcome({ ...previous, pendingAfter: 4n }).kind).toBe("unconfirmed");
    expect(claimOutcome({ ...previous, pendingAfter: 1n }).kind).toBe("unconfirmed");
    expect(claimOutcome({ ...previous, pendingAfter: 0n, paidAfter: 4n }).kind).toBe("unconfirmed");
  });

  it("does not blame the budget when there was nothing to claim", () => {
    const outcome = claimOutcome({ pendingBefore: 0n, paidBefore: 6_000_000n, paidAfter: 6_000_000n });
    expect(outcome).toEqual({ kind: "nothing-pending" });
  });
});
