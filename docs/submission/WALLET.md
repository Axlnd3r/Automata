# Wallet changes on BSC testnet

The [Chrome test](../../app/test/wallet-live.mjs) opens the local Next.js production build against the documented campaign 4. An injected EIP-1193 test provider emits account changes in the same page. Hardhat resolves the two project promoter accounts in Node. Chrome uses the app's normal wagmi connector, Zama React SDK, RPC, ACL and hosted relayer. The test does not send transactions or use gas.

## Run

Use a trusted checkout with Node 24, Chrome and the [isolated Playwright tools](VERIFIER.md). Install the locked packages at the root and in `app/`. Configure the public chain, vault and token addresses in `app/.env.local` for the [documented deployment](../EVIDENCE.md#contracts). No Redis service is required. From the repository root, run the following commands.

```sh
npm --prefix app run build
node app/test/wallet-live.mjs --probe
npx hardhat run --network bscTestnet --no-compile app/test/wallet-live.mjs
```

The probe creates a temporary account in memory, checks the public ACL and attempts to decrypt promoter A's rate without access. An explicit entitlement refusal is required. This probe can finish without a successful relayer read.

The full run requires `PROMOTER_A_PRIVATE_KEY` and `PROMOTER_B_PRIVATE_KEY` in the project Hardhat keystore. Enter the password at the local Hardhat prompt only. The [test provider](../../app/test/wallet-live-provider.mjs) checks the account addresses against the recorded roster. It signs only user decryption permits for the active account, the BSC testnet decryption verifier, the campaign vault and cUSDCMock. Each permit is valid for one day. The test closes the temporary browser context at the end. Closing a browser does not revoke signatures.

## Checks and limits

1. A explicitly reveals the recorded campaign payout. B opens the same page through an account change and sees locked fields. B then reveals their own rate. Returning to A requires another click.
2. The test pauses a successful response from the relayer before handing it to the SDK, switches to B and releases the response unchanged. It observes the promoter view for 2.5 seconds and checks that no clear amount appears.
3. B checks A's rate on the public page. Both the ACL and the SDK must deny access. A can reveal the same handle after switching and clicking. Switching to B and disconnecting must clear that result.
4. At checkpoints the test examines IndexedDB key names for the SDK's `zama:decrypt:` namespace. It does not inspect stored credential values or perform a general memory audit.

The runner starts a loopback server. It writes progress and HTTP statuses to `reports/wallet-live/probe.log` and `reports/wallet-live/promoters.log`. Each run replaces its log. Only a final `DONE` indicates completion. A timeout or a transport error cannot count as an ACL denial. The provider simulates wallet events, so individual extension behavior still needs separate coverage.

## Offline regression checks

```sh
npm --prefix app test
node app/test/public-decryption.mjs
node app/test/wallet-isolation.mjs
node app/test/claim-outcomes.mjs
```

These use simulated services. They cover an initial relayer failure, exhausted retries, real SDK error classification in unit tests, account changes during backoff, late responses and claim outcomes.
