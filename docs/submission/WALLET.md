# Wallet changes on BSC testnet

The [Chrome test](../../app/test/wallet-live.mjs) runs against the local Next.js build by default. Production mode opens [Automata on Vercel](https://automata-one-blue.vercel.app). An injected EIP-1193 test provider emits account changes in the same page. Hardhat resolves the two project promoter accounts in Node. Chrome uses the app's normal wagmi connector, Zama React SDK, RPC, ACL and hosted relayer. The test does not send transactions or use gas.

## Local build

Use a trusted checkout with Node 24, Chrome and the [isolated Playwright tools](VERIFIER.md). Install the locked packages at the root and in `app/`. Configure the public chain, vault and token addresses in `app/.env.local` for the [documented deployment](../EVIDENCE.md#contracts). No Redis service is required. From the repository root, run the following commands.

```sh
npm --prefix app run build
node app/test/wallet-live.mjs --probe
npx hardhat run --network bscTestnet --no-compile app/test/wallet-live.mjs
```

The probe creates a temporary account in memory, checks the public ACL and attempts to decrypt promoter A's rate without access. An explicit entitlement refusal is required. This probe can finish without a successful relayer read.

The full run requires `PROMOTER_A_PRIVATE_KEY` and `PROMOTER_B_PRIVATE_KEY` in the project Hardhat keystore. Enter the password at the local Hardhat prompt only. The [test provider](../../app/test/wallet-live-provider.mjs) checks the account addresses against the recorded roster. It signs only user decryption permits for the active account, the BSC testnet decryption verifier, the campaign vault and cUSDCMock. Each permit is valid for one day. The test closes the temporary browser context at the end. Closing a browser does not revoke signatures.

## Deployed app

Before using the project signers, confirm that the production alias resolves to the intended release in the project owner's Vercel account. The provider accepts the exact production origin or the local loopback server. It checks the current top-level page, route and campaign on each request. The target setting accepts only `production` or `local`. There is no custom URL option.

Run the following commands from the repository root in a private terminal. This mode uses the same project signers and permit restrictions as the local build.

```sh
AUTOMATA_WALLET_TARGET=production node app/test/wallet-live.mjs --probe
AUTOMATA_WALLET_TARGET=production npx hardhat run --network bscTestnet --no-compile app/test/wallet-live.mjs
```

For Windows Command Prompt, set the target for each invocation in a separate process.

```bat
cmd /d /c "set AUTOMATA_WALLET_TARGET=production&& node app/test/wallet-live.mjs --probe"
cmd /d /c "set AUTOMATA_WALLET_TARGET=production&& node_modules\.bin\hardhat.cmd run --network bscTestnet --no-compile app/test/wallet-live.mjs"
```

The production run checks campaign 4 and then opens [campaign 5](../EVIDENCE.md#campaign-5) in a fresh context. The latter uses existing synthetic data and assumes the original unpaid referral counts. A later claim or batch may change these values. Confirm current campaign state before interpreting a mismatch. The runner never creates or resets registrations.

## Checks and limits

1. A explicitly reveals the recorded campaign payout. B opens the same page through an account change and sees locked fields. B then reveals their own rate. Returning to A requires another click.
2. The test pauses a successful response from the relayer before handing it to the SDK, switches to B and releases the response unchanged. It observes the promoter view for 2.5 seconds and checks that no clear amount appears.
3. B checks A's rate on the public page. Both the ACL and the SDK must deny access. A can reveal the same handle after switching and clicking. Switching to B and disconnecting must clear that result.
4. At checkpoints the test examines IndexedDB key names for the SDK's `zama:decrypt:` namespace. It does not inspect stored credential values or perform a general memory audit.
5. On campaign 5, [the referral check](../../app/test/wallet-live-referrals.mjs) requires a locked view, an explicit click and a new successful relayer read at each step of A → B → A. Disconnecting clears the result.

The runner writes `probe.log` and `promoters.log` in `reports/wallet-live/` for the local build or `reports/wallet-production/` for the deployed app. Each run replaces its log. Only a final `DONE` indicates completion. A timeout or a transport error cannot count as an ACL denial. The provider simulates wallet events, so individual extension behavior still needs separate coverage.

## Production verification on 31 December 2026

Vercel resolved the alias to `dpl_67PQtWfNiRoWyrcAiZGgVtbtHR2z` for release `343c004`. The runner revision was `62e3e37`. The temporary account passed 6 checks, including explicit refusal by the ACL and SDK. The two project accounts passed 37 checks.

| Check                 | Observed result                                                                                                                    |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Campaign 4            | A's documented payout appeared after Reveal. B decrypted their own rate. Returning to A required a new click.                      |
| Delayed result        | A's successful response reached the SDK after switching to B. No plaintext appeared in B's view during the 2.5-second observation. |
| Public access         | The ACL and SDK denied B access to A's rate. A decrypted the same handle. Switching to B and disconnecting cleared the result.     |
| Campaign 5            | The two promoters saw their expected synthetic counts in order, 3 → 2 → 3. Each step used a new response.                          |
| Browser storage       | Four promoter checkpoints and one temporary account checkpoint found no stored SDK decryption result keys.                         |
| Signing and transport | Eight promoter permits and one temporary account permit were verified. Seven successful reads. Zero transactions.                  |

Five initial decryption POSTs returned HTTP 400 with `validation_failed` and a timestamp detail. All five recovered through the app's existing retry behavior. The run did not establish which clock caused the rejection. These responses were counted separately from explicit permission refusals.

## Offline regression checks

```sh
npm --prefix app test
node app/test/public-decryption.mjs
node app/test/wallet-isolation.mjs
node app/test/claim-outcomes.mjs
```

These use simulated services. They cover an initial relayer failure, exhausted retries, real SDK error classification in unit tests, account changes during backoff, late responses and claim outcomes.
