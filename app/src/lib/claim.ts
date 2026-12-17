export interface ClaimValues {
  /** Unpaid referrals before the claim. */
  pendingBefore: bigint;
  /** Total paid to the promoter before and after the claim. */
  paidBefore: bigint;
  paidAfter: bigint;
}

export type ClaimOutcome = { kind: "paid"; amount: bigint } | { kind: "nothing-pending" } | { kind: "budget-short" };

/**
 * A claim pays in full or not at all (PRD section 7), so comparing `paidTo` before and after
 * tells the promoter what happened without the contract revealing anything else.
 */
export function claimOutcome({ pendingBefore, paidBefore, paidAfter }: ClaimValues): ClaimOutcome {
  if (paidAfter > paidBefore) return { kind: "paid", amount: paidAfter - paidBefore };
  if (pendingBefore === 0n) return { kind: "nothing-pending" };
  return { kind: "budget-short" };
}

/** BLUEPRINT 7.4 messages, plus one for a claim with no verified referrals. */
export function claimMessage(outcome: ClaimOutcome, format: (amount: bigint) => string): string {
  switch (outcome.kind) {
    case "paid":
      return `Paid ${format(outcome.amount)}.`;
    case "nothing-pending":
      return "You had no verified referrals waiting to be paid, so nothing was paid.";
    case "budget-short":
      return "The campaign budget can't cover this claim yet. Nothing was paid and your referrals are still pending.";
  }
}
