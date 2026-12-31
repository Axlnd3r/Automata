# Evidence

**17 December 2026** · BSC testnet (chain ID 97) · [BscScan](https://testnet.bscscan.com)

Campaign #1 paid promoter A **6 cUSDCMock**. The organizer and aggregate auditor each decrypted **20 funded, 6 paid, 14 remaining**. Campaign #2 recorded 20 promoters in a single batch. [Gas and HCU breakdown](HCU.md).

## Contracts

| Contract                   | Address                                                                                                                        | Deploy tx                                                                                                                                                               |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CommissionVault            | [`0xa06dD56B57275B903ccF0d67146FE0209259D0ae`](https://testnet.bscscan.com/address/0xa06dD56B57275B903ccF0d67146FE0209259D0ae) | [0x24600415799d64344184fdb082249d611ed5e7bc2b5f7b4ee9ef02ce27c4423c](https://testnet.bscscan.com/tx/0x24600415799d64344184fdb082249d611ed5e7bc2b5f7b4ee9ef02ce27c4423c) |
| cUSDCMock (ERC-7984, Zama) | [`0xbD875FBC6048461f703691793049Da082CeF9e78`](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) | deployed by Zama                                                                                                                                                        |
| USDCMock (ERC-20, Zama)    | [`0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC`](https://testnet.bscscan.com/address/0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC) | deployed by Zama                                                                                                                                                        |

Hardhat Ignition deployed [CommissionVaultModule](../ignition/modules/CommissionVault.ts) at block 148963824 using solc 0.8.27, Cancun and 200 optimizer runs. The deployed code is 9,436 bytes. `TOKEN()` returned cUSDCMock. Its `underlying()` matched USDCMock, both tokens returned six decimals and the wrapper rate was 1. The [Ignition record](../ignition/deployments/chain-97/deployed_addresses.json) identifies the vault used by the scripts and the local app.

## End-to-end run

| Role                   | Testnet wallet                                                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Organizer and verifier | [`0x67eC8764d2FBe354686076FD3727aFAc2B817956`](https://testnet.bscscan.com/address/0x67eC8764d2FBe354686076FD3727aFAc2B817956) |
| Promoter A             | [`0x5Ca8E3A00d0BDBE5a0D5c55272CDF3E05Eba5b1d`](https://testnet.bscscan.com/address/0x5Ca8E3A00d0BDBE5a0D5c55272CDF3E05Eba5b1d) |
| Promoter B             | [`0x485F6Df4E14c8D28c0C9BfaAcCb7f44b2F7AFd48`](https://testnet.bscscan.com/address/0x485F6Df4E14c8D28c0C9BfaAcCb7f44b2F7AFd48) |
| Aggregate auditor      | [`0xbE2947674CF6b20A4C1dc1A89Cf6505043Ad6433`](https://testnet.bscscan.com/address/0xbE2947674CF6b20A4C1dc1A89Cf6505043Ad6433) |

The encrypted rates were 2 and 3 cUSDCMock per signup. Epoch 1 submitted the counts `[3, 1]` in promoter order. The table discloses selected test values for reproducibility. BscScan shows transaction metadata, public mint and wrap amounts, and ciphertext handles. Decrypted results came from authorized wallets via `@zama-fhe/sdk` 3.9.2.

| Step | Function                         | Tx hash                                                                                                                                                                 | Gas used | Result and reader                                                                   |
| ---- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------: | ----------------------------------------------------------------------------------- |
| 1    | createCampaign                   | [0xe08099a71f22bb6a9e57ceec2d75d8d6eb32f1d015b895b523fd70c59d14fa47](https://testnet.bscscan.com/tx/0xe08099a71f22bb6a9e57ceec2d75d8d6eb32f1d015b895b523fd70c59d14fa47) |   353451 | Campaign #1, organizer is the verifier.                                             |
| 2    | addPromoters                     | [0x086eb830fa1902ae64097440e138e42a7a69327017fce11c242d0cbf3b8823d8](https://testnet.bscscan.com/tx/0x086eb830fa1902ae64097440e138e42a7a69327017fce11c242d0cbf3b8823d8) |  1023533 | A decrypted rate 2. B later decrypted rate 3 in Chrome.                             |
| 3    | USDCMock.mint                    | [0x500855ea90662685d10dd7dabb00eb0f743fdaa5a07df6dc5bb46ed210e6c5c1](https://testnet.bscscan.com/tx/0x500855ea90662685d10dd7dabb00eb0f743fdaa5a07df6dc5bb46ed210e6c5c1) |    52575 | 20 USDCMock minted (public).                                                        |
| 3    | USDCMock.approve                 | [0xecf4c4fa169032fb8b004e7f625ae0f016d372ea37c363192477ff767a154ad5](https://testnet.bscscan.com/tx/0xecf4c4fa169032fb8b004e7f625ae0f016d372ea37c363192477ff767a154ad5) |    46892 | Approved the wrapper for 20 USDCMock (public).                                      |
| 3    | shield                           | [0xfd86f93edaca87b8442648b9fe295125c51dd3656d27f7d6915d3d26a6b047d7](https://testnet.bscscan.com/tx/0xfd86f93edaca87b8442648b9fe295125c51dd3656d27f7d6915d3d26a6b047d7) |   374961 | Wrapped 20 USDCMock into cUSDCMock (public).                                        |
| 4    | confidentialTransferAndCall      | [0xaf0fc6689fd2329672d1fddb728630b27e82202caf8c3ed203d37736c19cf562](https://testnet.bscscan.com/tx/0xaf0fc6689fd2329672d1fddb728630b27e82202caf8c3ed203d37736c19cf562) |  1082263 | Organizer decrypted budget 20.                                                      |
| 5    | recordBatch                      | [0x5bb64933d81b58a46979f25086e2cbab08fb33f294bc13de92c799d52c721e05](https://testnet.bscscan.com/tx/0x5bb64933d81b58a46979f25086e2cbab08fb33f294bc13de92c799d52c721e05) |   546089 | A decrypted 3 pending referrals. B later decrypted 1 in Chrome.                     |
| 6    | tBNB to promoter A for claim gas | [0x31d62e03a37a5f59684121229e5b9095b21d79592ce652274341b5f1ce5db954](https://testnet.bscscan.com/tx/0x31d62e03a37a5f59684121229e5b9095b21d79592ce652274341b5f1ce5db954) |    21000 | 0.0001185824 tBNB to A for claim gas.                                               |
| 6    | claim                            | [0x5d702475bd02694bf954af80a84869f5dfd2e0caf42224fe6cd1e1b538c57bc6](https://testnet.bscscan.com/tx/0x5d702475bd02694bf954af80a84869f5dfd2e0caf42224fe6cd1e1b538c57bc6) |   938620 | A decrypted paidTo = 6 and a balance increase of 6 cUSDCMock.                       |
| 7    | grantAuditor                     | [0xa193dfc18a58604d071883f4a9dadd9ac657df9bdc679d5b0c0d1a9b9d6d78db](https://testnet.bscscan.com/tx/0xa193dfc18a58604d071883f4a9dadd9ac657df9bdc679d5b0c0d1a9b9d6d78db) |   196579 | Organizer and aggregate auditor each decrypted budget 14, funded 20, paid 6.        |
| 8    | Decryption check                 | n/a                                                                                                                                                                     |      n/a | Promoter B and the aggregate auditor each received `NotEntitledError` for A's rate. |
| HCU  | createCampaign                   | [0xa31c3215780c0ac4781c2f3cc441ed9895b9ebf7aea6ccc2d9453029ef56ff02](https://testnet.bscscan.com/tx/0xa31c3215780c0ac4781c2f3cc441ed9895b9ebf7aea6ccc2d9453029ef56ff02) |   336351 | Campaign #2, no funds or claims.                                                    |
| HCU  | addPromoters (20)                | [0xb07b5450a6b680a3b4767d895d3c4997f176c3d4961f6dc18377b67657633133](https://testnet.bscscan.com/tx/0xb07b5450a6b680a3b4767d895d3c4997f176c3d4961f6dc18377b67657633133) |  7461771 | 20 rates in one encrypted input.                                                    |
| HCU  | recordBatch (20)                 | [0xf763779433a1c4d1af057e77391dee44405c87196e444157e50bacc6a230856e](https://testnet.bscscan.com/tx/0xf763779433a1c4d1af057e77391dee44405c87196e444157e50bacc6a230856e) |  3576278 | Epoch 1, 20 counts in one encrypted input.                                          |

### How the run resumed

- After `createCampaign`, `scripts/e2e-testnet.ts` stopped with `Encryption failed - HTTP request failed. - HTTP request failed. - HTTP request failed. - fetch failed`. Windows DNS returned `ENOTFOUND` for Zama's public key storage host. The retry used the address resolved by WSL for that host in the test process, with TLS verification enabled.
- After `recordBatch`, the script reported `pending A (promoter A): expected an integer, got 3.` The SDK returned a number for the encrypted 32-bit count. [The regression test](../test/TestnetSession.ts) covers the conversion to bigint.
- Local continuations of the E2E script reused the creation receipt, then checked the existing organizer, promoter order, epoch, rate, pending count and pre-claim totals before proceeding. Neither funding nor the batch was repeated. `scripts/hcu-testnet.ts` ran separately for campaign #2. Each transaction above was checked against a successful RPC receipt.

## Browser

Chrome 158.0.8127.109 ran the production build on localhost. An injected EIP-1193 test provider forwarded approved requests to viem wallets unlocked locally from the Hardhat keystore. The browser and Next.js server did not receive the wallet private keys. No browser extension was used.

### Campaign #1

Each of the four project wallets signed a one-day Zama permit covering the vault and cUSDCMock. In separate browser contexts, the app hid values until **Reveal**, reused the permit for subsequent values and hid the results again on disconnect.

| View              | Values revealed                                              |
| ----------------- | ------------------------------------------------------------ |
| Organizer         | 14 remaining, 20 funded, 6 paid                              |
| Promoter A        | Rate 2, pending 0, paid 6, balance 6 cUSDCMock               |
| Promoter B        | Rate 3, pending 1                                            |
| Aggregate auditor | 14 remaining, 20 funded, 6 paid. No individual values shown. |

Without a wallet, the public view showed seven encrypted handles in the access checker. The ACL allowed A to read A's rate, denied B and the auditor that same rate, and allowed the auditor to read the remaining budget.

### Campaign #3

The browser used a separate campaign to preserve the results of the two-promoter run. The verifier used the organizer wallet. A second browser context submitted a mock signup through B's referral link.

The unconfigured app returned HTTP 503 from the nonce endpoint. For the browser test, the installed Upstash client used a temporary local Redis 7 instance through a test REST adapter. Hosted Upstash was not tested. The first verifier list request returned HTTP 502 because raw `HGETALL` results included field IDs. After [the fix](DECISIONS.md) and a production rebuild, the verifier retried against the existing registration.

The organizer signed separate requests to list, verify and mark registrations. Redis contained exactly one registration marked `batched` at epoch 1. The public activity endpoint returned seven entries, including the matching claim hash. The browser submitted the contract calls below. The test runner sent the gas top-up to B from the organizer wallet.

| Function                         | Tx hash                                                                                                                                                                 | Gas used | Result                                         |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------: | ---------------------------------------------- |
| createCampaign                   | [0xf8cbe13dd4db5371f37aeceb6cf71aed4e7c45d101a46337bc2b94d8ff085ac3](https://testnet.bscscan.com/tx/0xf8cbe13dd4db5371f37aeceb6cf71aed4e7c45d101a46337bc2b94d8ff085ac3) |   336351 | Campaign #3, organizer as verifier.            |
| addPromoters                     | [0x9610ce10c150dafe967ad1902b3a834b76ea8c09bfd2b93ba628c60ef30a1db5](https://testnet.bscscan.com/tx/0x9610ce10c150dafe967ad1902b3a834b76ea8c09bfd2b93ba628c60ef30a1db5) |   675409 | B added at a rate of 3 cUSDCMock.              |
| mint                             | [0x73bd3b4f74d1e01d1af0bc0d23dfcce6bed7b37c65cd5398f5182f2bec58eff5](https://testnet.bscscan.com/tx/0x73bd3b4f74d1e01d1af0bc0d23dfcce6bed7b37c65cd5398f5182f2bec58eff5) |    52575 | 100 USDCMock minted to the organizer.          |
| approve                          | [0xd755f5605367099cdee81b12b4c38abbc0433288f24bb5d8b4cc6e6d9c772b05](https://testnet.bscscan.com/tx/0xd755f5605367099cdee81b12b4c38abbc0433288f24bb5d8b4cc6e6d9c772b05) |    46880 | Allowance of 4 USDCMock.                       |
| wrap                             | [0x7d71d681d61e2b03804efea8759d1103d8916b52635ae33ff9f3867e08536715](https://testnet.bscscan.com/tx/0x7d71d681d61e2b03804efea8759d1103d8916b52635ae33ff9f3867e08536715) |   354348 | 4 USDCMock shielded.                           |
| confidentialTransferAndCall      | [0x4f67ff3bb2d1c4979d6153cab77bc89bf51ffc718f6ffb8347a94c8b134078d4](https://testnet.bscscan.com/tx/0x4f67ff3bb2d1c4979d6153cab77bc89bf51ffc718f6ffb8347a94c8b134078d4) |  1056874 | Organizer decrypted budget 3 cUSDCMock.        |
| recordBatch                      | [0xc761e238920a6f889e8646a19c39d1be9965946c4abff95d962b836e27e5594e](https://testnet.bscscan.com/tx/0xc761e238920a6f889e8646a19c39d1be9965946c4abff95d962b836e27e5594e) |   387309 | One verified signup for B in epoch 1.          |
| grantAuditor                     | [0x8967bae3e7672be895bae3efeb0cd114f2de0f3ad9a501fa7782c6c4eca0e73d](https://testnet.bscscan.com/tx/0x8967bae3e7672be895bae3efeb0cd114f2de0f3ad9a501fa7782c6c4eca0e73d) |   170679 | Aggregate access.                              |
| tBNB to promoter B for claim gas | [0x6ae1f787dfc634755cae9b3063ac600beb52618f5c3ed7ba31dc6cf31445489b](https://testnet.bscscan.com/tx/0x6ae1f787dfc634755cae9b3063ac600beb52618f5c3ed7ba31dc6cf31445489b) |    21000 | Organizer sent 0.0001267382 tBNB to B for gas. |
| claim                            | [0xb7186fb424a2accd668a6587672659424a91383e2602a067e1cd47dd4d960252](https://testnet.bscscan.com/tx/0xb7186fb424a2accd668a6587672659424a91383e2602a067e1cd47dd4d960252) |  1003352 | Chrome displayed “Paid 3.00 cUSDCMock.” for B. |

All 24 unique receipts across the three campaigns and deployment returned success. Combined gas fees were **0.0022309471 tBNB**. At [block 148968038](https://testnet.bscscan.com/block/148968038), the four wallets held a combined 0.0987690529 tBNB, matching the initial 0.101 tBNB minus those fees. All three campaigns had reached epoch 1.

The temporary Redis instance was removed after the run. The mock registration and local activity list were ephemeral. The transactions remain on BSC testnet.

### Campaign #4

The [three-minute walkthrough](submission/PITCH.md) uses a separate campaign on the same vault. Chrome 158 used a local injected wallet provider backed by project testnet accounts. The organizer, promoters A and B and the aggregate auditor signed one-day permits scoped to the vault and token. Promoter C was a temporary test address, [`0x8A092B005Aa19BdAFf4326b210901a7A8adD2BbB`](https://testnet.bscscan.com/address/0x8A092B005Aa19BdAFf4326b210901a7A8adD2BbB), with zero referrals and no claim.

The first browser run timed out while waiting for the budget to appear after funding. The second session resumed campaign #4, checked the promoter order and epoch, then revealed the existing budget. No transaction was repeated. The table combines public receipt data with intentionally disclosed test inputs and wallet results. The encrypted amounts cannot be read from the receipts alone.

| Operation                   |     Block | Transaction                                                                                                                                                             | Observed result                                         |
| --------------------------- | --------: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| createCampaign              | 148969943 | [0x1d49acee4721e1630126e4affd4b618132513707bbe38f80d68ff1a130c752f9](https://testnet.bscscan.com/tx/0x1d49acee4721e1630126e4affd4b618132513707bbe38f80d68ff1a130c752f9) | Organizer is also the verifier.                         |
| addPromoters                | 148970076 | [0x1a63a0f584a5173bacd2dc55f97e17d67875a0aff504863f02ec925c31c01b10](https://testnet.bscscan.com/tx/0x1a63a0f584a5173bacd2dc55f97e17d67875a0aff504863f02ec925c31c01b10) | Three test addresses and encrypted rates of 2, 3 and 4. |
| approve                     | 148970118 | [0x298c0e534f1113a6ab7283c68e0beaa849c2420e02f9d4513508f4f76562b03e](https://testnet.bscscan.com/tx/0x298c0e534f1113a6ab7283c68e0beaa849c2420e02f9d4513508f4f76562b03e) | Allowance for 25 USDCMock.                              |
| wrap                        | 148970132 | [0x79a5bc56db2aefb562441e36741e2978435f9441c7d2818a57d65c89068be1d2](https://testnet.bscscan.com/tx/0x79a5bc56db2aefb562441e36741e2978435f9441c7d2818a57d65c89068be1d2) | Public transfer of 25 USDCMock to the wrapper.          |
| confidentialTransferAndCall | 148970194 | [0xcdfeced0ce7f7e6b4413fe5a8ebd0e2ec63053fac603a360088d22d91357bf32](https://testnet.bscscan.com/tx/0xcdfeced0ce7f7e6b4413fe5a8ebd0e2ec63053fac603a360088d22d91357bf32) | Organizer revealed a budget of 20 cUSDCMock.            |
| recordBatch                 | 148971794 | [0x5c27515635d0f932185a2fd01a53564544e7372e7a586d31a5e6773379bf5ee3](https://testnet.bscscan.com/tx/0x5c27515635d0f932185a2fd01a53564544e7372e7a586d31a5e6773379bf5ee3) | Epoch 1 includes all three promoters.                   |
| grantAuditor                | 148971847 | [0xc738e1a115a6fd450978f9aab9d45e5ed8b5b89ddda030b8857e500abf21bea2](https://testnet.bscscan.com/tx/0xc738e1a115a6fd450978f9aab9d45e5ed8b5b89ddda030b8857e500abf21bea2) | Aggregate scope for the project auditor.                |
| Claim gas for A             | 148971876 | [0x1f03ef273571b00612e6e7e3f4e89a5e93df2051b2adb4e21dc1fab03ebb9f9f](https://testnet.bscscan.com/tx/0x1f03ef273571b00612e6e7e3f4e89a5e93df2051b2adb4e21dc1fab03ebb9f9f) | Organizer sent 0.0000988174 tBNB to A for gas.          |
| claim                       | 148971961 | [0x0ba4c155cfcc960968fd681187a586205806f51a2f9e84d4954aaa95b8e68a51](https://testnet.bscscan.com/tx/0x0ba4c155cfcc960968fd681187a586205806f51a2f9e84d4954aaa95b8e68a51) | A saw “Paid 6.00 cUSDCMock.” in Chrome.                 |

- Five mock registrations progressed from pending through verified to batched. Temporary local Redis held three for A and two for B, all at epoch 1. The verifier submitted the encrypted vector in A, B, C order, including C’s zero. The app listed seven activities. The approval and gas transfer are separate receipts.
- The vault emitted `BatchRecorded` for campaign 4 and epoch 1. The original confirmation label advanced to 2 after refreshing the campaign. The [offline browser regression](submission/VERIFIER.md) verifies the fix. The video shows the public activity entry.
- A revealed a rate of 2 and three pending referrals. After the claim, the aggregate auditor revealed 20 funded, 6 paid and 14 remaining. The wallet-free view displayed handles.
- The onchain ACL allowed the organizer and A to read A’s rate. It denied B and the aggregate auditor. B also tried to decrypt A’s rate in Chrome and the network refused. The local Redis instance was removed after verification.

All nine receipts succeeded. The four campaigns and deployment now have **33 unique successful transactions**. At [block 148972185](https://testnet.bscscan.com/block/148972185), the four project wallets held **0.0982648029 tBNB** combined, equal to 0.101 tBNB less 0.0027351971 tBNB in gas.

## Public claim replay, 30 December 2026

The experimental [Claim Inspector](../reference/claim-audit/README.md) read the 33 public receipts above. The replay at [block 151441347](https://testnet.bscscan.com/block/151441347) covered the 18 vault-related receipts for campaigns 1, 3 and 4. It checked 162 executor operations against the rule sequence and matched 27 final state handles. The three individual claims contained 18, 18 and 17 executor operations. Campaign 2 had no claim.

An independent run restricted to the six receipts for campaign 4 matched 60 operations and 12 handles at block 151441341. Replacing the budget debit operand with the requested transfer handle in a local copy caused rejection for each campaign. No transaction was sent. These checks establish consistency of the public operation links under the documented trust assumptions. They do not establish a positive transfer, the underlying amounts, or the accuracy of the off-chain registrations.

## Verifier recovery, 30 December 2026

The updated [verifier tests](submission/VERIFIER.md) passed with 66 Vitest cases, TypeScript, lint and a production build with 19 generated pages. The signed handler test used five registrations, local RPC responses and in-memory storage. Redis 7.0.15 accepted a single reservation during competing sends and returned identical confirmations after an interrupted write for both 5 and 1,000 rows. Chrome recovered the third simulated epoch after remounting without an extra wallet transaction.

The read-only receipt check on the [original campaign 4 batch](https://testnet.bscscan.com/tx/0x5c27515635d0f932185a2fd01a53564544e7372e7a586d31a5e6773379bf5ee3) matched the reconstructed calldata digest `0x36b21b265ad61c9a39ddec0f742856073b973049b59df6f4f324b486857291c2` and rejected epoch 2. No new BSC transaction was signed. A combined run with hosted Upstash and a live wallet remains unverified.

## Wallet isolation, 30 December 2026

The same [Chrome regression test](../app/test/wallet-isolation.mjs) ran against the app sources from `9f1f68e` and the updated sources. It uses the real promoter and public views, the Zama React SDK 3.9.2 hooks, TanStack Query and React Activity. The wallet, SDK services, contract reads, transaction submission, receipts and activity log are simulated. Page network requests are blocked.

| Check                        | Before              | After               |
| ---------------------------- | ------------------- | ------------------- |
| Chrome assertions            | 6 passed, 36 failed | 42 passed, 0 failed |
| Storage and retry unit tests | 2 passed, 5 failed  | 7 passed, 0 failed  |

Before the fix, a second eligible wallet could see the first wallet's simulated 6.00 cUSDCMock payout. A late permit could also advance a claim to the wallet write. The updated test checks account round trips, disconnects, chain and connector changes, navigation, campaign and handle changes, ACL target edits and late completions. It holds the first Reveal open while a second click for the same handle must finish independently.

Run from the repository root with Chrome and the [isolated browser tools](submission/VERIFIER.md) installed.

```sh
npm --prefix app ci
npm --prefix app test
node app/test/wallet-isolation.mjs
```

All 73 app tests, lint, TypeScript and the production build passed (19 generated pages). Storage tests spy on the SDK's IndexedDB adapter. This run did not sign a transaction or test a live wallet switch against the BSC testnet relayer.

## Claim results, 30 December 2026

[Q1 to Q5](../test/CommissionVault.outcomes.ts) use the local FHEVM mock and the app's actual claim formatter. Before the fix, Q4 displayed a one-unit transfer as `0.00`, and Q5 reported a short budget after a zero-rate claim reduced pending referrals from one to zero. The initial run passed three checks and failed two. The final run passed all five, including the same-epoch top-up, exact deadline seconds and separate verifier access checks.

The production and default Hardhat profiles each passed 34 tests (26 mock vault cases and eight script cases). Vitest passed 78 tests. [Chrome claim checks](../app/test/claim-outcomes.mjs) passed 25/25 twice with identical output. The 42 wallet isolation checks passed unchanged. The browser uses actual components, React SDK hooks and simulated SDK services, wallets and RPC. Local Redis tested batch recovery with five and 1,000 rows. The build generated 19 pages.

Run from the repository root with both locked packages and the [browser tools](submission/VERIFIER.md) installed.

```sh
npm test
npm test -- nodejs --build-profile production test/CommissionVault.outcomes.ts
npm --prefix app test
node app/test/claim-outcomes.mjs
node app/test/wallet-isolation.mjs
```

### Read-only BSC claim check

The [receipt check](../app/test/claim-receipt.mjs) verifies chain 97, the vault, block, sender and event for the documented [campaign 4 claim](https://testnet.bscscan.com/tx/0x0ba4c155cfcc960968fd681187a586205806f51a2f9e84d4954aaa95b8e68a51). It compares two public handles against the Claim Inspector snapshot. Use the public vault configuration in `app/.env.local`. No wallet is required.

```sh
node --env-file=app/.env.local app/test/claim-receipt.mjs --recent
node --env-file=app/.env.local app/test/claim-receipt.mjs
```

- The explicit `--recent` run matched `paidTo` and `pendingReferralsOf` at block 151457527. Another claim or batch may supersede these handles.
- The default run requires historical state at receipt block 148971961. Both the SDK and viem testnet endpoints returned `missing trie node` on the historical read. The test exits with an error. A recent match cannot establish the state at the old block.
- The UI reads the end of the receipt block. Other transactions in that block may affect the result. The app reports unavailable state without retrying the transaction. No new transaction was signed. Live decryption, wallet switching with the hosted relayer and a hosted Upstash run remain unverified for this revision.

## Claim Inspector in the app, 31 December 2026

Chrome ran the [production app test](../app/test/claim-inspector.mjs) on localhost. The public pages replayed the [saved evidence](../app/src/lib/claim-audit/snapshot.json) at block 151441347. The browser then fetched each campaign's six documented receipts directly from BSC testnet and checked its final handles at a recent block. The claim handles matched the saved replay for all three campaigns.

| Campaign | Live snapshot block                                      | Receipts | Executor operations | Final handles |
| -------: | -------------------------------------------------------- | -------: | ------------------: | ------------: |
|        1 | [151597068](https://testnet.bscscan.com/block/151597068) |        6 |                  55 |             9 |
|        3 | [151597072](https://testnet.bscscan.com/block/151597072) |        6 |                  47 |             6 |
|        4 | [151597063](https://testnet.bscscan.com/block/151597063) |        6 |                  60 |            12 |

The activity endpoint was unavailable during the live run. Each JSON summary identified that limitation. The browser used only the recorded hashes. App tests cover merging activity entries, campaigns outside the archive and two consecutive claims with simulated data. The activity API returns up to 200 entries. An incomplete history can prevent replay. No check proves the absence of omitted transactions that leave the checked handles unchanged.

On campaign 4, Chrome rejected a copy with the wrong budget operand. The original JSON stayed identical. The panel fit a 360-pixel viewport with full handles visible. Blocking the RPC removed the export until the saved snapshot was selected again. An injected provider simulated the aggregate auditor's address. That account exported the same public summary without requesting a signature. There was no decryption or transaction submission.

The [shared replay](../reference/claim-audit/README.md) passed 31 tests. Vitest passed 89 tests and Hardhat passed 34. Chrome also passed all 25 claim outcome and 42 wallet isolation checks with simulated services. TypeScript, lint and the production build passed with 19 generated pages.

Run from the repository root after installing the locked packages and the [isolated browser tools](submission/VERIFIER.md). Build with the documented vault and token configured in `app/.env.local`. The first browser command simulates contract reads. The second allows public RPC reads. Both start and stop a loopback server and save local reports under `reports/claim-inspector/`.

```sh
npm --prefix app test
npm --prefix app run typecheck
npm --prefix app run lint
npm --prefix app run build
node app/test/claim-inspector.mjs
node app/test/claim-inspector.mjs --live
```

## Wallet changes on BSC testnet, 31 December 2026

The [live browser test](submission/WALLET.md) uses the existing campaign 4, one Chrome tab and the hosted Zama testnet relayer. An injected EIP-1193 test provider emits account changes. The local Hardhat keystore supplies the two actual promoter signers. The test checks each permit's signer, domain, vault, token and one-day duration. No new claim or other transaction was submitted.

In the first run with both accounts, A revealed the documented payout. B saw locked fields and could reveal their own rate. Returning to A required a new click. A successful relayer response was held until B was active. The promoter view stayed locked when it was released. The onchain ACL and SDK denied B access to A's rate.

Two initial HTTP 400 responses on the promoter page were followed by successful requests. On the public page, after switching from B to A, another HTTP 400 ended the only attempt. The test timed out waiting for A's value. The runner also had an overly narrow success text selector. It now checks the full status message. The [offline reproduction](../app/test/public-decryption.mjs) established that the UI labelled a request failure as an access refusal.

The public page now tries decryption at most three times per click. A wallet change cancels the retry. An SDK `NotEntitledError` stops immediately. Other failures produce a separate error. Two of the four browser checks failed before the fix. All four passed afterward. The five retry unit tests went from four passing to five. Vitest passed 104 tests. Chrome passed the 42 wallet isolation and 25 claim outcome checks with simulated services. Lint, typecheck and the production build passed with 19 generated pages.

On the updated build a fresh unprivileged account received an explicit ACL and SDK denial. This probe had no successful relayer reads. A first run with the project signers timed out after 16 network failures before the first permit. The next probe succeeded and the full run on revision `ddd3e2b` completed at 02:28 UTC with 23 passing checks, five one-day permits, four successful relayer reads and zero transactions.

| Campaign 4 check   | Observed on the updated build                                                                                                                            |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Promoter A → B → A | A revealed the documented payout. B saw locked fields and revealed only their own rate. Returning to A required another click.                           |
| Delayed response   | The browser released a successful response for A after switching to B. No clear amount appeared during the 2.5-second observation window.                |
| Public view        | The ACL and SDK denied B access to A's rate. A explicitly decrypted that same handle. Switching back to B cleared the result. Disconnect left it hidden. |
| Browser storage    | Three IndexedDB checks found no keys with the SDK's `zama:decrypt:` prefix.                                                                              |

The hosted relayer returned three HTTP 400 responses with the label `validation_failed` and timestamp details. Each retry received HTTP 202 followed by HTTP 200, including the public-page request that previously timed out. The test used actual project signers and the hosted relayer. It simulated account-change events through an injected provider. It did not test a specific wallet extension or prove erasure of all browser memory.

## Verifier API and activity log, 31 December 2026

Two [HTTP privacy tests](../app/src/lib/http.test.ts) failed before the fix. A simulated service failure caused the installed Upstash client to include a Redis command with a synthetic display name in the HTTP 502 response. Another response included the simulated RPC path. Both tests passed after the handler stopped returning unexpected service messages. Explicit validation errors keep their status and instructions. Vitest passed 106 tests and the production build generated 19 pages.

The [signed API scenario](submission/VERIFIER.md#testing-the-upstash-client) passed with in-memory storage and again with the installed Upstash client, a loopback REST adapter and temporary Redis 7. Five registrations moved from pending to verified to batched. The API rejected unsigned and replayed requests, rejected a competing reservation and accepted an identical confirmation without a duplicate activity entry. The test verified removal of all seven temporary keys. The separate Lua tests passed with five and 1,000 registrations, including interrupted writes and concurrent confirmations. Campaign reads and receipts in the signed scenario were simulated. The hosted command stopped before connecting because the test database URL and token were unavailable.

In a second run, the local Next.js production server used temporary Redis and the real BSC testnet RPC. Campaign 4 returned HTTP 401 without a signature, 403 for a signed request from an unrelated temporary account, 401 on nonce reuse and 409 for registration after the deadline. The activity API validated six documented transaction hashes per campaign and ignored one repeated batch per campaign. This reconstructed the log from public receipts. It did not recover the original registration IDs.

| Campaign | BSC block | Receipts | Executor operations | Final handles |
| -------: | --------: | -------: | ------------------: | ------------: |
|        1 | 151608984 |        6 |                  55 |             9 |
|        3 | 151608989 |        6 |                  47 |             6 |
|        4 | 151608979 |        6 |                  60 |            12 |

Chrome used the activity log and the documented hashes together. The 18 receipts are a subset of the 33 successful receipts checked against the deployment. The [campaign 4 batch](https://testnet.bscscan.com/tx/0x5c27515635d0f932185a2fd01a53564544e7372e7a586d31a5e6773379bf5ee3) matched the original calldata digest. At block 151607985 both public claim handles matched. Reads of claim block 148971961 still returned `missing trie node`. No new transaction was sent.

## Hosted Upstash, 31 December 2026

The [signed verifier scenario](submission/VERIFIER.md#testing-the-upstash-client) ran against a dedicated hosted Upstash Redis database in Singapore. The first attempt returned HTTP 502 during registration and cleaned up its one test key. The cause was not established. PING, INCR, EXPIRE and GET then succeeded. Both the retry and the final run with the shared [Redis client](../app/src/lib/redis.ts) and Upstash rate limiter passed.

- Five synthetic registrations progressed from pending to verified to batched. The handlers rejected unsigned requests, reused nonces and competing reservations. Repeating the confirmation succeeded, and the activity log contained one entry. The final run verified cleanup of seven isolated keys.
- The local Next.js production build used hosted Redis. Reading activity returned HTTP 200. An unsigned registration list returned 401. Ten invalid submissions from one test IP returned 400 and the eleventh returned 429. The counter had a TTL and was removed. Neither Redis credential appeared in the 52 static assets checked.
- Chrome checked campaigns 4, 1 and 3 against the BSC testnet RPC at blocks 151612826, 151612831 and 151612835. The activity endpoint was reachable. The documented receipts supplied the historical transactions. No original registration records were imported into the new database.
- Vitest passed 111 tests. Typecheck, lint and the production build passed with 19 generated pages. The local Redis tests still passed with five and 1,000 registrations.

The signed registration test used a temporary verifier and simulated BSC responses. The Chrome check used public chain reads. No project wallet submitted a new batch, and no on-chain transaction was sent.

## Campaign #5

On 31 December 2026, the [live verifier test](submission/VERIFIER.md#campaign-5-on-bsc-testnet) used the local Next.js production build, hosted Upstash Redis in Singapore, the deployed vault on chain 97 and the hosted Zama testnet relayer. Chrome used an injected EIP-1193 provider with the existing organizer and promoter A and B signers from the project keystore. The organizer also acted as verifier.

| Transaction    |     Block |  Gas used | Hash                                                                                                                                                                    |
| -------------- | --------: | --------: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| createCampaign | 151630545 |   336,351 | [0x85c9ff38ead30832be65075257acf8e6651e49ba393a9804c2f3ea83e051e1a8](https://testnet.bscscan.com/tx/0x85c9ff38ead30832be65075257acf8e6651e49ba393a9804c2f3ea83e051e1a8) |
| addPromoters   | 151630621 | 1,023,521 | [0xe3ab2cfbabe3a852a093fa587c3e2065c81923d6f500d9bf65ecbee5bc5e1cfc](https://testnet.bscscan.com/tx/0xe3ab2cfbabe3a852a093fa587c3e2065c81923d6f500d9bf65ecbee5bc5e1cfc) |
| recordBatch    | 151630689 |   546,089 | [0x6ca34764ed8b4dbdcaf7f4940b90d8b9b6b1964d117a811bbefc642ed35e1ffb](https://testnet.bscscan.com/tx/0x6ca34764ed8b4dbdcaf7f4940b90d8b9b6b1964d117a811bbefc642ed35e1ffb) |

The three successful transactions cost **0.0001905961 tBNB** in total. No tokens were moved. The campaign has no funding or claims.

- Five synthetic signups returned HTTP 201. The unsigned list and reuse of a signed list request returned HTTP 401. The browser verified the five signups and encrypted two counts in one input for the vault.
- The server reserved the ordered selection before submission. The vault emitted `BatchRecorded(5, 1)`. The Redis epoch marker matched the transaction hash and calldata digest `0xa51923569baccae425faacb0486674867ad546f8fee275562bbd143fa19d3ab6`. All five records were batched in epoch 1. The UI disabled another send. Reconfirming the original receipt returned the same records, with three entries in the public activity log.
- The synthetic test deliberately checked 3 pending referrals for A and 2 for B. Chrome switched A → B → A. Each view was locked until Reveal. All three values matched after separate one-day permits scoped to the vault and token. Two initial decryption POSTs returned HTTP 400. Both retries returned 202 followed by 200. The cause of those two responses was not classified.
- At block 151630718 the ACL allowed each pending handle to its own promoter, the organizer and the vault. The other promoter had no permission. These are eight ACL reads. No wallet extension was tested.

## Verifier privacy, 31 December 2026

Local checks after the campaign 5 run used synthetic registrations. The browser tests used the installed React SDK hooks with simulated wallet, SDK services and RPC. No transaction was sent or hosted record changed. [Commands and setup](submission/VERIFIER.md#regression-commands).

- Vitest passed 132 tests across 17 files. The 10 new tests first failed on the original code. They cover signed deployment details, API cache and redirect policy, and page headers.
- Chrome passed 32 verifier privacy checks. Returning to a hidden route or changing connector required another signature. HTTP 401 and 403 closed the list. The test held the nonce, signature, list, verification, encryption, reservation and receipt at separate points while changing sessions. It checked that pending work stopped and the session cache dropped plaintext counts.
- The existing wallet, claim and public decryption scripts passed 42, 25 and 4 checks. Receipt recovery took three simulated submissions across three epochs.
- The signed API scenario passed with five signups in memory and through an isolated Redis instance. The local Redis checks covered 5 and 1,000 rows and removed all seven adapter test keys.
- The production server on loopback returned the expected headers for three pages, a 400 response for a missing nonce address and a 401 response for an unsigned registration list.

## Public deployment, 31 December 2026

[Automata](https://automata-one-blue.vercel.app) runs on Vercel with the existing BSC testnet contracts. The CLI resolved the public URL to production deployment `dpl_67PQtWfNiRoWyrcAiZGgVtbtHR2z` for release `343c004`. The deployment was Ready with functions in `sin1` (Singapore). The release included the Next.js app and API. No repository push or contract deployment was needed.

- The first build reported seven npm findings. After the scoped `ws` override and build dependency updates in D-036, the clean Vercel install reported zero findings. The local production and full app lockfile checks also reported zero. These checks cover published npm advisories.
- The release passed 132 unit tests, type checking, lint, a 19-page build, the API and receipt recovery scenarios, and 103 offline browser checks.
- A fresh Chrome session passed 25 checks on the final public URL. [Campaign 4](https://automata-one-blue.vercel.app/public/4) loaded. [Campaign 5](https://automata-one-blue.vercel.app/public/5) showed two promoters and epoch 1. Its activity feed returned the three expected public entries. The organizer view required a wallet.
- An unsigned registration list returned HTTP 401. The nonce endpoint returned HTTP 400 without an address. All three API responses included `Cache-Control: no-store`. This public check used read-only calls and did not sign a permit, send a transaction or add registrations.

## Production wallet checks, 31 December 2026

The [live browser run](submission/WALLET.md#production-verification-on-31-december-2026) tested the public URL above using the real BSC testnet ACL and Zama relayer. The temporary account passed 6 checks and the promoters passed 37. Seven reads completed, four in campaign 4 and three in campaign 5. Five initial timestamp validation errors recovered on retry. No transactions were sent.

The regression run passed 137 app tests, 34 Hardhat tests and 103 offline browser checks. Compilation, type checking, lint, the production build and local Redis scenarios passed. The [campaign 4 receipt](https://testnet.bscscan.com/tx/0x5c27515635d0f932185a2fd01a53564544e7372e7a586d31a5e6773379bf5ee3) matched epoch 1 and was rejected for epoch 2. The app lockfile checks returned zero published npm findings. This is an internal verification of selected flows. A separate security review and extension-specific tests remain outstanding.

## Local interface checks, 31 December 2026

The UI build generated 19 static pages and passed type checking, lint and 141 app tests. The [Chrome regression](../app/test/terminal-ui.mjs) passed all 15 checks twice, including five viewport sizes from 320 to 1366 pixels wide, an emulated swipe, keyboard rotation, the WebGL fallback, privacy dialog, role navigation and connection errors. The 103 offline wallet, verifier, claim and decryption checks also passed. These runs used a local build and did not sign a real permit or send a transaction. The subsequent [guided build](submission/JUDGES.md) generated 22 pages and passed 19 Chrome checks. With external requests blocked, the demo matched the six saved campaign 4 receipts, 60 operations and 12 final handles, and rejected the changed debit. The [illustrated walkthrough](../app/test/commission-guide.mjs) brought the browser suite to 24 checks. All passed, including the six example buttons, four role views, a budget shortfall, and the print layout. A local Chrome export produced one A4 page. These are mock interactions and do not validate new onchain payments.
