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
