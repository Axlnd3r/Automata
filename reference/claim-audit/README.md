# Automata Claim Inspector

This experimental F13 report checks how a CommissionVault settlement used public FHEVM handles on BSC testnet. It does not request a wallet, a decryption permit or a private key.

## In the app

Open **Claim Inspector** on a public campaign or on its auditor page. The [shared verifier](../../app/src/lib/claim-audit/verify.ts) also powers the standalone report below. The app includes a public snapshot for campaigns 1, 3 and 4. **Check on BSC** combines the recorded hashes with the campaign activity log and reads the receipts and a recent state directly from the RPC. A missing log limits the check to the documented transactions. An empty history cannot establish that nobody claimed.

The app exports a campaign summary with transaction hashes, public handles and the source block. The standalone tool exports the complete normalized evidence instead. To update the app's checked-in snapshot and event ABI, run the default collector, then `node reference/claim-audit/export.ts` and the regression tests. Review the public data before committing it. The app builds without the root dependencies or a local `reports/` directory.

## Run from the repository root

Use Node 24.23.0 and the root lockfile. No Hardhat deployment or application server is needed. The first command installs the toolchain. The second reads the public testnet RPC from the Zama SDK. The remaining commands use local files.

```sh
npm ci
node reference/claim-audit/collect.ts
node reference/claim-audit/verify.test.ts
npm exec -- tsc -p reference/claim-audit
node reference/claim-audit/build.ts
```

Open `reports/claim-audit/index.html` directly. It embeds `snapshot.json`, the verifier, and the public endpoint configuration. The first view checks the saved records offline. **Recheck on BSC** fetches the included receipts and a fresh state snapshot. **Test altered copy** replaces the budget subtraction operand with the requested payment handle in memory. The verifier should reject that substitution. The original input stays intact.

The browser test uses Chrome and the existing [isolated browser tools](../../docs/submission/VERIFIER.md). Run `node reference/claim-audit/browser.test.mjs --live` after building the default report. It also tests the disconnected case and JSON export.

### Check one campaign

Pass a text file listing its public receipt hashes, one per line. Include creation, promotions, funding, batches, grants and claims for the same deployed vault. This replaces the local snapshot upon successful verification. Regenerate the HTML afterward. The regression suite expects the original three campaigns, so regenerate the default snapshot before running it.

```sh
node reference/claim-audit/collect.ts --history hashes.txt
node reference/claim-audit/build.ts
```

## What is checked

1. Resolve the vault and immutable token from Ignition, insert the token in every compiler-reported immutable slot, and compare the expected runtime hash with the code at the snapshot block. Require chain 97 and the matching token getter.
2. Decode events only from the configured vault, token and executor. Use the event ABI from the pinned host package. Exclude the input proof bytes from the normalized data. Treat a successful `VerifyInput` event as evidence of the import, without re-verifying its proof.
3. Replay the vault in block and transaction order. Match rate and referral caps, input roles, campaign funding including the ERC-7984 callback and refund path, and promoter order. The final roster is read at one block. An append-only roster is assumed.
4. For each claim, match the width conversion, multiplication, campaign affordability, conditional selection, token balance check, debit, credit and transfer event. The amount selected by the token must feed the equality check, paid-to total, budget debit and aggregate paid total. The equality result must control the pending count.
5. Compare the final epoch, three aggregate handles and three handles per promoter with the snapshot. Check the block hash again. The default manifest comes from [EVIDENCE.md](../../docs/EVIDENCE.md). Campaign 2 has no claim and is outside this report.

## Trust boundary

A rule match identifies symbolic operation dependencies. Equal handle references show that the same encrypted object was used. Different references can encode equal values. Zero transfers can generate successful claims. The report never determines which branch won or how much moved.

The live path trusts the RPC, chain history, Zama host, deployed token and the local deployment artifact. The token's input balance handles are opaque at each transfer. The checker follows their use inside the operation. It does not reconcile the token's entire ledger, validate coprocessor arithmetic, check ACL grants, prove referral authenticity or detect duplicate off-chain signups. The receipt list is supplied. The tool cannot prove the absence of omitted transactions that leave the checked state unchanged.

The offline report checks internal consistency only. Anyone can edit a local HTML or JSON file. For independent verification, use a trusted checkout and re-fetch the receipts. The collector covers direct calls for this vault and token version. Withdrawal, multiple vault actions in one receipt and alternate token operation sequences are unsupported. Rebuild the manifest after the campaign changes. An unavailable RPC is reported separately from the saved result.

Technical references include [Zama symbolic execution](https://docs.zama.org/protocol/protocol/overview/coprocessor) and the [vault implementation](../../contracts/CommissionVault.sol).
