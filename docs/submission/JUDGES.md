# Why Automata?

## A short answer for the judges

> Event organizers want to account for every commission. Promoters want to check their own pay without revealing the deal they negotiated. Automata gives both sides a way to do that on BNB Smart Chain. Zama FHE lets the vault calculate a commission and check the remaining budget while those numbers stay encrypted. In our testnet run, an auditor reconciled the totals and a second promoter was denied access to the first promoter’s rate. You can test the accounting rule yourself without connecting a wallet.

## What would you do if you won?

> We would tackle the part the blockchain cannot see. Today we trust a verifier to count genuine signups. We would put the award toward a ticketing integration and a testnet pilot with one organizer and three promoters. We would compare every eligible signup and claim with a separate ledger, publish any discrepancies, and prepare the system for independent review. Our first measure of success is whether each valid signup earns exactly one credit.

The following is a proposed plan. Partner recruitment, budget and dates are open.

| Period     | Work funded                                                                                                                                                                              | Decision at the end                                                                                                                                   |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Days 1–30  | Prototype signed signup records from a ticketing provider. Test duplicates, invalid signatures and cancellations. Keep attendee identities off chain.                                    | Compare the accepted records with the verifier’s proposed counts, including a promoter with zero referrals. Document any way the counts can diverge.  |
| Days 31–60 | Recruit one organizer and three promoters for a testnet pilot. Run the organizer’s existing reconciliation process alongside Automata. Include a short budget and a later top-up.        | Target zero missing or duplicate credits. Reconcile every attempted claim, including any unpaid balance. Investigate every mismatch before expansion. |
| Days 61–90 | Publish aggregate results, observed gas per batch, time to claim, and organizer reconciliation time against the original process. Ask whether the organizer would run a second campaign. | Publish what failed as well as what worked. Prepare a reproducible review package covering the vault, verifier and wallet flows.                      |

A signature identifies the issuer of a record. The pilot must still test whether the issuer reports genuine attendance and whether the verifier submits the right totals. These are open questions. A mainnet decision requires successful reconciliation, independent review and remediation, and supported token and SDK integrations on the target chain.

## Show the workflow first

Open **How it works** on the guided build. Use the six illustrations to explain how one event organizer pays a promoter for verified signups. Wallet A organizes and verifies. Wallet B shares the link and claims. The dashed buttons advance the example locally. **Open Organizer** and **Open Promoter** open the actual app in another tab.

In **Compare roles**, start with the organizer. Three signups at 2 cUSDCMock each earn 6, leaving 14 of the 20 funded. Switch to the promoter, aggregate auditor and public views to show which numbers disappear. A single promoter’s pay can still be inferred from aggregate totals. Select **Try a budget shortfall** as organizer to see all three referrals remain pending. The example is illustrative. The separate testnet campaign below used three promoters.

## Show the evidence

1. On the guided build, select **Try demo** and **Verify saved receipts**. The browser checks six saved campaign #4 receipts, 60 FHE operations and 12 final encrypted handles. It needs no wallet. The [existing public inspector](https://automata-one-blue.vercel.app/public/4) also provides the check under **Inspect claims**.
2. Select **Test altered copy**. The local checker substitutes the requested payment for the token’s actual transfer in a copy of the budget calculation. It rejects that change. Nothing is sent to the chain. The check establishes how the encrypted references connect. A public observer still cannot tell how much moved, or even whether the payout was positive.
3. Open **Why Automata?** and explain the difference between the public records and the [test results the team disclosed](../EVIDENCE.md#campaign-4). The aggregate auditor read 20 funded, 6 paid and 14 remaining in cUSDCMock. A second promoter’s request to decrypt the first promoter’s rate was refused.
4. For a new run, select **Try it with two wallets** and follow the six steps. This guide uses a new campaign and example amounts. The guide advances manually and never signs on the user’s behalf.

## Questions to expect

**Why use FHE here?** Multiple promoters draw from the same budget. Every claim changes what is available for the next one. The contract can multiply, compare and update that encrypted state without publishing each promoter’s earnings. When funds fall short, the claim pays zero and the pending referrals remain available for a later attempt before the deadline.

**Who still has to be trusted?** The verifier sees mock registrations and supplies counts. The organizer can read campaign values. Zama’s protocol handles the computation and authorized decryption. Addresses, timing, promoter counts and shielding amounts are public. Small groups can make totals revealing. See the [privacy model](../../PRIVACY.md).

**How far has this scaled?** We recorded a [20-promoter batch](../HCU.md) in one BSC testnet transaction using 3,576,278 gas. Twenty is the current campaign cap. We have no evidence yet for larger campaigns or a production cost per signup.

**Who would adopt it first?** Event organizers already paying different referral rates are the first audience. A repeat campaign and lower reconciliation effort would be early signs of value. If those hold, we would test encrypted tiered rewards with affiliate programs. Pricing, adoption and commercial partnerships remain unvalidated.
