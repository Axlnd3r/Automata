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
    const outcome = claimOutcome({ pendingBefore: 3n, paidBefore: 0n, paidAfter: 0n });
    expect(claimMessage(outcome, format)).toBe(
      "The campaign budget can't cover this claim yet. Nothing was paid and your referrals are still pending.",
    );
  });

  it("does not blame the budget when there was nothing to claim", () => {
    const outcome = claimOutcome({ pendingBefore: 0n, paidBefore: 6_000_000n, paidAfter: 6_000_000n });
    expect(outcome).toEqual({ kind: "nothing-pending" });
  });
});
