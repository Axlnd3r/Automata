export interface ClaimValues {
  /** Unpaid referrals before the claim. */
  pendingBefore: bigint;
  /** Only needed when a nonempty claim produced no increase in paidTo. */
  pendingAfter?: bigint;
  /** Total paid to the promoter before and after the claim. */
  paidBefore: bigint;
  paidAfter: bigint;
}

export type ClaimOutcome =
  | { kind: "paid"; amount: bigint }
  | { kind: "nothing-pending" }
  | { kind: "budget-short" }
  | { kind: "cleared" }
  | { kind: "unconfirmed" };

/** A zero-rate claim settles because sent == owed == 0. A zero transfer alone cannot identify a short budget. */
export function claimOutcome({ pendingBefore, pendingAfter, paidBefore, paidAfter }: ClaimValues): ClaimOutcome {
  if (paidAfter < paidBefore) return { kind: "unconfirmed" };
  if (paidAfter > paidBefore) return { kind: "paid", amount: paidAfter - paidBefore };
  if (pendingBefore === 0n) return { kind: "nothing-pending" };
  if (pendingAfter === 0n) return { kind: "cleared" };
  if (pendingAfter === pendingBefore) return { kind: "budget-short" };
  return { kind: "unconfirmed" };
}

export function claimMessage(outcome: ClaimOutcome, format: (amount: bigint) => string): string {
  switch (outcome.kind) {
    case "paid":
      return `Paid ${format(outcome.amount)}.`;
    case "nothing-pending":
      return "You had no verified referrals waiting to be paid, so nothing was paid.";
    case "cleared":
      return "Your pending referrals were cleared. Nothing was paid.";
    case "unconfirmed":
      return "The claim was mined. Reveal your paid total and pending referrals to check the result.";
    case "budget-short":
      return "The campaign budget can't cover this claim yet. Nothing was paid and your referrals are still pending.";
  }
}
