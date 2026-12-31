# Automata

Pay promoters per verified signup in stablecoins. Rates, earnings and payouts stay encrypted onchain, computed with FHE, and only the right people can decrypt them.

Built for the Zama track ("Confidential Onchain Finance") of the BNB Privacy Hackathon on HackQuest. Runs on BSC testnet (chain ID 97) with Zama FHEVM and the ERC-7984 token cUSDCMock.

**Amounts are encrypted. Addresses and timing are public.**

[Open the live app](https://automata-one-blue.vercel.app), [inspect campaign 4](https://automata-one-blue.vercel.app/public/4) without a wallet, or read [the case for Automata and the proposed pilot](docs/submission/JUDGES.md).

[See Automata in 20 screenshots](docs/submission/GALLERY.md) · Follow a referral, compare access by role and check a claim against saved testnet receipts.

[![Automata home page with the interactive emblem and links to each role](docs/submission/screenshots/01-home.png)](docs/submission/GALLERY.md)

## The problem

An ordinary public token transfer exposes a promoter’s payout. Someone who knows the signup count can infer the negotiated rate. Organizers still need to account for spending, and promoters need to check their pay without giving competitors access to their terms.

## The solution

Automata is a commission vault. The organizer funds a campaign and registers promoters with rates that are encrypted in the browser. A verifier records verified signups per promoter as one encrypted vector per epoch. When a promoter claims, the contract multiplies the encrypted rate by the encrypted signup count, compares the result with the encrypted budget, and pays in full or pays zero, without anyone seeing the numbers. Each party can decrypt only the values the contract has shared with them.

## Where FHE does the work

| Step                    | What the contract computes on encrypted values                                                               | Why it has to stay encrypted                                        |
| ----------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| Add promoters           | Stores each rate, capped at 100 tokens with `FHE.min`                                                        | Rates are commercial terms promoters should not see from each other |
| Fund                    | Adds the amount the token actually moved to the budget                                                       | The budget reveals marketing spend                                  |
| Record a batch          | Adds one capped count to every promoter, zeros included                                                      | A batch must not show who brought signups                           |
| Claim                   | `owed = rate × pending`; `pay = owed ≤ budget ? owed : 0` with `FHE.select`; credits what the token returned | The payout reveals both rate and performance                        |
| Grant auditor           | Shares totals, or also every promoter's values, through the ACL                                              | Auditors see only the scope they were given                         |
| Withdraw after deadline | Returns the encrypted remainder to the organizer                                                             | The leftover budget reveals total spend                             |

No `if`, `require` or `revert` depends on an encrypted value. Reverts check only public conditions: caller, deadlines, epoch and array lengths.

Each claim changes the budget available for the next promoter. FHE lets the contract compute the payout and update this shared state without revealing the underlying numbers to the public.

## What is encrypted, what is public

See [PRIVACY.md](PRIVACY.md) for the full model, the known leaks and the trust assumptions.

| Encrypted (who can decrypt)                                                              | Public                                                  |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Rate, pending signups, paid amount per promoter (organizer, that promoter, full auditor) | Organizer, verifier, auditor and promoter addresses     |
| Budget, total funded, total paid (organizer, auditor)                                    | Transaction times and which function was called         |
| cUSDCMock balances (owner)                                                               | Number of promoters, last epoch, which promoter claimed |

## Try it

Start at **How it works** (`/demo/practice`). Select one of six drawings or use the illustrated buttons to practice a mock commission without a wallet. Under **Compare roles**, switch between the organizer, promoter, aggregate auditor and public views. **Try a budget shortfall** shows why a 6-token commission stays pending if the vault has only 4. **Print guide** puts all six steps on one page.

On the guided build, select **Try demo** (`/demo`), **Verify saved receipts** and **Test altered copy**. The browser checks the saved records of campaign 4 and rejects a deliberately incorrect debit in a local copy. **Explore privacy** explains what each role can see. **Why Automata?** (`/vision`) covers the evidence and proposed next steps. Drag the home emblem or use the arrow keys. Press Enter or double-click to reset it.

For a new test campaign, use **Open Organizer** or **Open Promoter**. The actual app opens in another tab. Keep the guide open while you switch accounts. For the deployed inspector, go directly to [campaign 4](https://automata-one-blue.vercel.app/public/4) and choose **Inspect claims**.

You need a browser wallet on BSC testnet (chain ID 97) and tBNB for gas. See [BNB Chain's faucet guide](https://docs.bnbchain.org/bnb-smart-chain/developers/faucet/) for funding options. You can mint test USDCMock from the app.

1. **Organizer.** Open _Organizer_, connect, and create a campaign with two deadlines.
2. **Promoters.** In the _Promoters_ tab add two or more promoter addresses with different rates. The rates are encrypted before they leave the browser.
3. **Funding.** In the _Funding_ tab get test USDCMock, shield some of it into cUSDCMock (this step is public), then fund the campaign with an encrypted transfer. Reveal the budget to check it.
4. **Signups.** As a promoter, open _Promoter_, copy the referral link and open it in another browser. Register with a nickname. This is a labelled mock event page.
5. **Verifier.** Open _Verifier_, load and verify registrations, then encrypt the counts. Sign a reservation for up to 1,000 signups, submit the wallet transaction and sign the receipt check. If interrupted, reload registrations and [recover the reserved epoch](docs/submission/VERIFIER.md#recovering-an-interrupted-batch).
6. **Claim.** As the promoter, reveal your values and claim. The app tells you whether you were paid or whether the budget could not cover the claim.
7. **Auditor.** Grant aggregate or full access to a third wallet and open _Auditor_ with it.
8. **Public view.** Open _Public view_ without a wallet. It shows exactly what BSC testnet exposes, what an observer can and cannot infer, and lets you ask the Zama ACL whether an address may decrypt a value.
9. **Claim Inspector.** On `/public/4` or the campaign's auditor page, select **Inspect claims**. Expand the transfer and accounting steps to compare the handles. **Test altered copy** checks that substituting the requested payment for the transferred amount breaks the budget rule. **Check on BSC** reads the receipts and recent vault state. **Export JSON** saves a public summary for this campaign.

## Status

The [Claim Inspector](reference/claim-audit/README.md) includes saved public evidence for campaigns 1, 3 and 4. For other campaigns it uses the app activity log. A match shows how the supplied transactions used encrypted handles. The payment outcome and amount remain undisclosed. The [browser checks](docs/EVIDENCE.md#claim-inspector-in-the-app-31-december-2026) cover the saved and live paths.

| Part                                                          | State                                                                          |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Contract `CommissionVault`                                    | 26 Hardhat FHEVM mock tests pass (C1 to C21 and Q1 to Q5).                     |
| Web app (organizer, verifier, promoter, auditor, public view) | 141 unit tests pass. Four project wallets signed decryption permits in Chrome. |
| Deployment to BSC testnet                                     | Deployed on chain 97. [Receipts and decrypted results](docs/EVIDENCE.md).      |
| Live demo URL                                                 | [Automata on BSC testnet](https://automata-one-blue.vercel.app)                |

The [claim regression tests](docs/EVIDENCE.md#claim-results-30-december-2026) cover exact base units, zero-rate settlements, short budgets and missing receipt state. The [wallet isolation regression](docs/EVIDENCE.md#wallet-isolation-30-december-2026) runs 42 checks in Chrome with simulated wallet and relayer services.

The [production wallet test](docs/submission/WALLET.md#production-verification-on-31-december-2026) passed 43 checks on the deployed app using the hosted Zama relayer. An injected test provider switched between project signers in Chrome. Campaign 4 kept a late response for A hidden from B. Campaign 5 required a fresh click and relayer read at each step of A → B → A.

In [campaign 5](docs/EVIDENCE.md#campaign-5), the organizer verified five mock signups stored in hosted Upstash and submitted one encrypted batch on BSC testnet. Both promoters decrypted their own pending counts through the hosted Zama relayer. The browser required another click after each wallet switch. The run ended before funding or claims. The [verifier guide](docs/submission/VERIFIER.md) distinguishes the live run from the isolated regression tests.

The mock tests compute in cleartext. On BSC testnet, promoter A claimed 6 cUSDCMock. The organizer and aggregate auditor each decrypted 20 funded, 6 paid and 14 remaining. A second campaign recorded all 20 promoters in one batch. The Chrome test used a third campaign and temporary local Redis. Promoter B claimed 3 cUSDCMock for one verified signup.

The [demo transcript](docs/submission/PITCH.md) follows [campaign #4](docs/EVIDENCE.md#campaign-4). Five mock signups produced one encrypted batch for three promoters, including a zero count. Promoter A claimed 6 cUSDCMock. Promoter B could see the claim but could not decrypt A's rate. Run the app locally and open `/public/4` to inspect the current handles and check permissions without connecting a wallet. The original mock registration store and activity log were temporary.

## Contracts on BSC testnet

| Contract                                  | Address                                                                                                                        |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| CommissionVault                           | [`0xa06dD56B57275B903ccF0d67146FE0209259D0ae`](https://testnet.bscscan.com/address/0xa06dD56B57275B903ccF0d67146FE0209259D0ae) |
| cUSDCMock (ERC-7984, deployed by Zama)    | [`0xbD875FBC6048461f703691793049Da082CeF9e78`](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) |
| USDCMock (ERC-20 underlying, public mint) | [`0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC`](https://testnet.bscscan.com/address/0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC) |

Zama protocol contracts (ACL, coprocessor, KMS verifier) come from `ZamaBscConfig` in `@fhevm/solidity` and from the `bscTestnet` preset in `@zama-fhe/sdk`. They are not hardcoded.

## Run it locally

Requires Node.js 22.23.4 or newer.

```sh
# Contracts
npm install
npm run compile
npm test                 # 26 FHEVM mock tests and 8 testnet script tests
npm run lint

# Web app
cd app
npm install
# Configure the public addresses in .env.local and the server credentials in .env.
# Use ../.env.example for the variable names.
npm run dev
npm test && npm run typecheck && npm run lint && npm run build
```

Set `NEXT_PUBLIC_VAULT_ADDRESS` to `0xa06dD56B57275B903ccF0d67146FE0209259D0ae` and use the token addresses above for `NEXT_PUBLIC_TOKEN_ADDRESS` and `NEXT_PUBLIC_UNDERLYING_ADDRESS`. The app uses the SDK's public BSC testnet RPC unless you set `NEXT_PUBLIC_BSC_RPC_URL`.

Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in the ignored `app/.env` for registrations and the activity log. The [server client](app/src/lib/redis.ts) reads these values on demand. Missing credentials return HTTP 503. Each IP has separate fixed windows of 10 registration attempts per 10 minutes, 30 nonce requests per minute and 30 activity submissions per minute. The deployment proxy must supply the client IP.

Deploy the web app and its API together. [Verifier signatures](docs/submission/VERIFIER.md) now include the chain ID and vault address. Reload older tabs and sign a fresh request. If a batch was already submitted, check the receipt before retrying.

The Vercel project is `automata`. Deploy from `app/` with the Next.js preset. The [deployment configuration](app/vercel.json) uses `npm ci` and the Singapore function region. Production uses the four public chain and contract settings above, the SDK's default RPC, and two Upstash secrets. Keep Redis credentials out of the browser bundle and preview deployments.

From the repository root, install the [isolated browser tools](docs/submission/VERIFIER.md#verifier-receipt-regression) and run `node app/test/terminal-ui.mjs` after the app build. This exercises the local UI in Chrome with external browser requests blocked. It uses no signing credentials.

### Deploy and run the testnet checks

From the repository root, run `npx hardhat keystore list` in the same OS account you will use for deployment. Use `npx hardhat keystore set NAME` for each missing entry and enter its value at the private prompt. Use separate testnet wallets for the organizer (`BSC_TESTNET_PRIVATE_KEY`), promoters (`PROMOTER_A_PRIVATE_KEY`, `PROMOTER_B_PRIVATE_KEY`) and auditor (`AUDITOR_PRIVATE_KEY`). Set `BSC_TESTNET_RPC_URL` to a chain 97 endpoint.

The organizer pays for deployment. Each script checks the organizer's balance before creating a campaign. It uses the current gas price and [measured gas use](docs/HCU.md) with a 25% margin. Just before the claim, the E2E script estimates gas for promoter A, then transfers only the shortfall for that gas limit. In the two-promoter script, promoter B and the auditor only sign decryption requests.

At 0.1 gwei, the two-promoter run budgets up to 0.00058 tBNB after deployment. The separate 20-promoter test needs another 0.0014375 tBNB at that price. Allow for price changes and additional transactions when testing the browser app.

```sh
npm run deploy:bscTestnet
npm run e2e:bscTestnet
npm run hcu:bscTestnet
```

After deployment, copy `CommissionVaultModule#CommissionVault` from `ignition/deployments/chain-97/deployed_addresses.json` into `NEXT_PUBLIC_VAULT_ADDRESS` in `app/.env.local`. Restart the dev server or rebuild the production app to pick up the new address.

## How this meets the Zama track criteria

- **Use case.** Performance-based pay where rates and budgets are commercial secrets. Influencer campaigns are the first case; sales commissions, delivery fees and affiliate programs have the same shape.
- **Confidentiality design.** Encrypted arithmetic on shared state (rate × signups against a budget many people draw from), encrypted conditional payment with `FHE.select`, constant-shape batches, per-role ACL grants, and an honest public list of what still leaks.
- **Functionality on BSC testnet.** The contract inherits `ZamaBscConfig`. The app uses the SDK `bscTestnet` preset and real cUSDCMock. See [transaction receipts and browser checks](docs/EVIDENCE.md).
- **UX.** Every action shows its state (encrypting, waiting for signature, pending transaction, waiting for decryption, done, error) with a BscScan link. Values are revealed only on click, with short-lived permits scoped to the vault and token.
- **Deployment limits.** Automata uses test tokens on BSC testnet. Before considering real funds, we need a reconciled pilot, independent review and remediation, plus verified token and SDK support for the deployment network.

## What would winning fund?

The vault computes on the counts it receives. It cannot establish that every registration was genuine. Our [proposed 90-day plan](docs/submission/JUDGES.md) starts with signed ticketing records and a testnet pilot with one organizer and three promoters. We would compare every signup and claim with an independent ledger, target zero missing or duplicate credits, and publish the discrepancies, costs and time to claim.

## Prior work

None. The repository starts from Zama's official `fhevm-hardhat-template` (first commit on 16 December 2026). The contracts, tests, scripts, and web app were all written during the hackathon window, as the git history shows.

## Repository

```
contracts/CommissionVault.sol      the vault
contracts/test/MockConfidentialToken.sol   ERC-7984 token for tests
test/                              contract tests C1 to C21
scripts/                           ABI export, BSC testnet E2E and HCU scripts
app/                               Next.js app and API routes
docs/                              PRD, BLUEPRINT, TASKS, DECISIONS, EVIDENCE, HCU (Indonesian)
PRIVACY.md                         privacy model
```
