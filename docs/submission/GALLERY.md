# Automata in 20 screenshots

An event organizer pays a promoter for each verified signup. Follow one commission from a referral link to a claim, then see what an independent observer can check.

[Practice a claim](#practice-a-claim) · [Run a campaign](#run-a-campaign) · [Check the public evidence](#check-the-public-evidence) · [Pilot proposal](#pilot-proposal) · [Mobile](#mobile)

![Automata home with the interactive emblem, demo and role links](screenshots/01-home.png)

**What stays private?** The vault computes with encrypted rates, counts, budgets and payouts. Anyone can see the participating addresses, transaction times and number of promoters.

![Explore privacy lists encrypted values and public metadata](screenshots/02-privacy.png)

## Practice a claim

Choose **How it works** on the home page. In this **Mock** example, three verified signups at 2 cUSDCMock each earn the promoter 6. A funded budget of 20 leaves 14 after the claim. You can try all six steps without a wallet.

![Six illustrated steps and the organizer’s view of the funded mock claim](screenshots/03-visual-guide.png)

**Try a budget shortfall.** With only 4 available, the vault pays zero. All three referrals stay pending for another claim before the deadline.

![Mock shortfall showing zero paid and four left](screenshots/04-shortfall.png)

**Restore the funded example and select Promoter.** The promoter can check their rate, count and commission. The campaign totals stay hidden.

![Promoter view shows the calculation and locks the campaign totals](screenshots/05-promoter-scope.png)

## Run a campaign

These screens show the role interfaces using a read-only test wallet provider and public project addresses on BSC testnet. The captures used no private keys, signatures, transactions or decryption. The organizer and promoter screens use campaign 5. The aggregate auditor screen uses campaign 4.

| 06 · Create a campaign                                                       | 07 · Set rates                                                                         |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Choose the verifier and set separate deadlines for referrals and claims.     | Add each promoter’s address and rate. The browser encrypts rates before submission.    |
| ![New campaign form and organizer’s campaigns](screenshots/06-organizer.png) | ![Campaign 5 promoter list, locked amounts and add form](screenshots/07-promoters.png) |

| 08 · Fund the vault                                                                          | 09 · Share a referral link                                                                                |
| -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Shield test USDCMock into cUSDCMock, then fund the campaign. Shielding is public.            | The promoter shares a personal link and can later claim here. The pictured URL points to a local preview. |
| ![Shield and fund controls with the confidential balance locked](screenshots/08-funding.png) | ![Promoter referral link, encrypted fields and claim button](screenshots/09-promoter.png)                 |

| 10 · Register                                                                          | 11 · Verify signups                                                                                                      |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| A visitor uses a test display name. The referral link identifies the promoter.         | The verifier signs in to review signups and submit one encrypted batch. This capture stops before loading registrations. |
| ![Empty mock signup form opened from a referral link](screenshots/10-registration.png) | ![Verifier tab before authentication](screenshots/11-verifier.png)                                                       |

**12 · Review totals.** The organizer granted aggregate access in campaign 4. The auditor can request campaign totals while individual promoter values remain outside this grant.

![Auditor view with encrypted totals and aggregate access](screenshots/12-auditor.png)

## Check the public evidence

| 13 · Find a campaign                                       | 14 · Inspect public records                                                                           |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Open **Public view** without a wallet.                     | Campaign 5 shows public activity, encrypted handles and transaction links.                            |
| ![Public campaign directory](screenshots/13-campaigns.png) | ![Campaign 5 public metadata, encrypted handles and transactions](screenshots/14-public-campaign.png) |

**15 · Check access.** In [campaign 4](https://automata-one-blue.vercel.app/public/4), select one promoter’s rate and enter another promoter’s address. **Ask the ACL contract** returns a denial for this pair. It checks permission without decrypting the rate.

![Public permission check denying a second promoter access to the first promoter’s rate](screenshots/15-access-check.png)

**16 · Trace the claim.** The Claim Inspector follows the encrypted value returned by the token through the vault’s budget update. The saved snapshot includes six receipts, 60 FHE operations and 12 final handles.

![Claim Inspector showing the requested and transferred handles from the saved records](screenshots/16-claim-inspector.png)

**17 · Test an altered copy.** **Try demo** lets you check the saved receipts and deliberately replace the transferred handle with the requested one in a local copy. The checker rejects the change. This demonstrates the accounting rule. The receipts alone cannot establish the payout amount or whether the signups were genuine.

![Wallet-free demo rejecting the altered budget debit](screenshots/17-receipt-test.png)

## Pilot proposal

**18 · Why Automata?** The proposed pilot would verify the source of signups, test reconciliation with an organizer and three promoters, and publish the findings. See the [judge brief](https://github.com/Axlnd3r/Automata/blob/master/docs/submission/JUDGES.md) for the milestones.

![Evidence from campaign 4 and the proposed first 90 days](screenshots/18-vision.png)

## Mobile

| 19 · Home                                                                 | 20 · Public view of the Mock example                                                              |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| ![Mobile home screen and role navigation](screenshots/19-mobile-home.png) | ![Mobile walkthrough with all amounts hidden in the public view](screenshots/20-mobile-guide.png) |

Captured in Chrome on 31 December 2026 from the [local app revision](https://github.com/Axlnd3r/Automata/commit/519e5f470888f11f6b83fe68bafb3685793ef624). The [testnet evidence](https://github.com/Axlnd3r/Automata/blob/master/docs/EVIDENCE.md) documents the separate signed runs. Select a screenshot on GitHub to open the original PNG.
