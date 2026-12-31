# Verifier receipt regression

In the original campaign #4 capture, the vault emitted `BatchRecorded(4, 1)` and the verifier marked five records as batched in epoch 1. The success message changed to “Epoch 2 recorded.” when the app refreshed `lastEpoch`. The next batch form and the previous receipt used the same number.

[The browser test](../../app/test/verifier-epoch.mjs) renders the verifier tab, batch planner and transaction status. It simulates wallet, SDK, contract reads, transaction submission and registration updates. Chrome blocks page network requests. It needs neither signing credentials nor test tokens.

Run from the repository root with the app dependencies installed and Chrome available. Set `CHROME_PATH` to a Chromium executable to use a different local installation. The tools live outside both packages.

```sh
npm install --prefix tmp/verifier-tools --no-save --package-lock=false esbuild@0.28.1 playwright-core@1.65.1
node app/test/verifier-epoch.mjs
```

| Submitted | Next form | Expected confirmation |
| --------: | --------: | --------------------- |
|         1 |         2 | Epoch 1 recorded.     |
|         2 |         3 | Epoch 2 recorded.     |

The first assertion failed before the fix. Both passed after the verifier kept the submitted epoch in component state. The [original receipt](https://testnet.bscscan.com/tx/0x5c27515635d0f932185a2fd01a53564544e7372e7a586d31a5e6773379bf5ee3) remains the source for the recorded campaign. The fix was checked offline without replaying a batch.

## Recovering an interrupted batch

Use **Load registrations** after a refresh. A reserved epoch blocks ordinary sends across tabs. The page remembers just the public transaction hash under the chain, vault, account, campaign and epoch in browser storage. If the hash is missing, copy it from the verifier's wallet and select **Retry marking as batched**. This signs an API message and checks the original receipt. It never submits a transaction.

If the wallet rejected the request or the transaction reverted, check its status before using **Retry reserved epoch**. A retry keeps the same epoch and the same ordered IDs. The browser may re-encrypt as the proof or roster changes. The server retains prior call digests in case a previous attempt confirms. Once the chain has recorded that epoch, only receipt recovery remains valid. A rejected or unknown send never automatically expires. Users should reconcile pending transactions before resending to avoid paying for an unnecessary revert.

The server reads the current epoch and deadline before reservation. Every verifier message names the chain, vault, campaign, action and one-time nonce. Mutations also include a digest of the chain, vault, ordered IDs and relevant request fields. The verifier signs the wallet transaction separately. The server checks the sender, vault address, transaction and receipt block identity, event campaign and epoch, and the original calldata digest before finalizing. A retry with the same transaction and selection succeeds. Conflicting confirmations fail.

The application trusts the verifier's encrypted counts. Redis enforces the reservation for clients using these routes. The contract cannot see registration IDs. A direct call to the vault, an older client, loss of the entire Redis database or a chain reorganization can require independent reconciliation. Keep the database dedicated to this deployment. Before switching versions, finish or reconcile older in-flight batches using the original records and receipt hashes. The updated API cannot reconstruct a missing pre-upgrade reservation.

### Regression commands

Run from the repository root after installing the locked packages at the root and in `app/`. The Redis check needs local `redis-server` and `redis-cli` on PATH. The browser setup appears above. The last command needs only the public app configuration for the documented BSC deployment.

```sh
npm --prefix app test
npm --prefix app run typecheck
npm --prefix app run lint
npm --prefix app run build
node app/test/verifier-api.mjs
node app/test/verifier-redis.mjs
node app/test/verifier-epoch.mjs
node app/test/verifier-privacy.mjs
node app/test/verifier-headers.mjs
node --env-file=app/.env.local app/test/verifier-receipt.mjs
```

- The API test signs messages using an ephemeral key and executes the actual HTTP handlers with local RPC and storage doubles.
- The Redis test exercises the same Lua compare-and-set through a dedicated ephemeral Unix socket with five and 1,000 registrations. It then runs the signed API scenario through the installed Upstash client and a loopback REST adapter.
- The browser test interrupts epoch 3 after the mocked receipt, remounts the verifier twice, checks recovery with and without browser storage and verifies that no fourth transaction was requested.
- The privacy test runs the verifier tab in Chrome with simulated wallet, API, RPC and SDK services. It checks that changing sessions stops pending work, that denied requests close the list and that the previous session's plaintext counts leave the mutation cache.
- The header test starts the production build on loopback. It checks the home page, organizer, referral form and API error responses with dummy storage settings.
- The receipt test reads a historical BSC transaction, re-encodes the call and rejects an incorrect epoch. It does not submit a new transaction or retroactively establish which off-chain IDs were included.

### Testing the Upstash client

Use Node 24 from the repository root. The [API scenario](../../app/test/verifier-api.mjs) signs with an ephemeral verifier, calls the actual route handlers and simulates BSC campaign data, transactions and receipts. It checks five pending registrations, a single-use nonce, verification, competing reservations, confirmation after the deadline, repeated confirmation and a single public activity entry. No wallet or gas is needed.

For a local run, use `node app/test/verifier-redis.mjs`. The adapter checks every command's key prefix. The test compares the Redis key count before and after the scenario.

For a hosted run, use a dedicated Upstash test database. Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in the ignored `app/.env`. Use the HTTPS REST endpoint and a write token. Keep both server-side. Avoid duplicate values in `app/.env.local`, which takes precedence in Next.js. Run the following command.

```sh
node --env-file=app/.env app/test/verifier-api.mjs --hosted
```

The hosted command exits before the first write if the endpoint or token is missing. It never falls back to in-memory storage. The [test middleware](../../app/test/verifier-upstash.mjs) prefixes every key, including Lua and rate-limit keys, with a fresh `automata:test:<uuid>:` value. It prints that prefix, deletes only keys used by the run and verifies their removal. If the process is killed or connectivity is lost, check that exact prefix for leftover test data. A successful run validates storage with signed API calls.

## Campaign 5 on BSC testnet

The [live browser runner](../../app/test/verifier-live.mjs) created [campaign 5](../EVIDENCE.md#campaign-5) with the organizer and two project promoters. It uses the actual app, hosted Redis and Zama relayer. A local test wallet signs in Node and emits account changes in Chrome. It never sends a private key to the page. The test retains five synthetic signups, the epoch marker and public activity in the project database.

The following command is the record of the live run. **It can submit transactions and spend testnet gas.** For ordinary regression testing use the isolated commands above. The live test is pinned to campaign 5. A fresh checkout without its transaction journal stops if campaign 5 already exists.

```sh
npx hardhat run --network bscTestnet --no-compile app/test/verifier-live.mjs
```

Use the production build for the documented deployment, server credentials in `app/.env`, public deployment variables in `app/.env.local`, the browser tools above and the dedicated project signers in the Hardhat keystore. Enter the password only at the local Hardhat prompt.

The [signing checks](../../app/test/verifier-live-provider.mjs) restrict the transaction sequence to campaign creation, adding the documented A and B addresses and recording epoch 1. The [chain checks](../../app/test/verifier-live-chain.mjs) verify the runtime, token, caller, gas cap of 0.0006 tBNB and receipts. The runner saves the hash before broadcast in `reports/hosted-batch/chain.json`. After an interruption, inspect the saved hashes first. A missing or reverted receipt stops the runner. Preserve the journal. Confirmed transactions are checked again and skipped. If a batch receipt exists while its reservation is still active, the runner uses the original hash to finish marking the records.
