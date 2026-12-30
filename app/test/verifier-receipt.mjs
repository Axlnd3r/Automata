// Read-only check against the campaign 4 batch documented in docs/EVIDENCE.md.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { buildSync } from 'esbuild';
import { bscTestnet } from '@zama-fhe/sdk/chains';
import { createPublicClient, decodeFunctionData, encodeFunctionData, http, keccak256 } from 'viem';

const hash = '0x5c27515635d0f932185a2fd01a53564544e7372e7a586d31a5e6773379bf5ee3';
const { outputFiles } = buildSync({
  stdin: {
    contents: `
  export {readCampaign,checkBatchTx} from "./app/src/lib/chain";
  export {commissionVaultAbi,configProblems} from "./app/src/lib/contracts";
`,
    resolveDir: process.cwd(),
  },
  external: ['viem', 'viem/*', '@zama-fhe/sdk/chains'],
  bundle: true,
  write: false,
  platform: 'node',
});
const mod = {};
new Function('module', 'require', outputFiles[0].text)(mod, createRequire(import.meta.url));
const { readCampaign, checkBatchTx, commissionVaultAbi: abi, configProblems } = mod.exports;
assert.deepEqual(configProblems, []);
const rpc = createPublicClient({ transport: http(process.env.NEXT_PUBLIC_BSC_RPC_URL || bscTestnet.network) });
assert.equal(await rpc.getChainId(), 97);
const { verifier } = await readCampaign(4n);
const tx = await rpc.getTransaction({ hash });
const { functionName, args } = decodeFunctionData({ abi, data: tx.input });
assert.equal(functionName, 'recordBatch');
assert.deepEqual(args.slice(0, 2), [4n, 1n]);
const reconstructed = keccak256(encodeFunctionData({ abi, functionName, args }));
const digest = await checkBatchTx(4n, 1, hash, verifier);
assert.equal(digest, reconstructed);
await assert.rejects(checkBatchTx(4n, 2, hash, verifier), { status: 400 });
process.stdout.write(
  JSON.stringify({ hash, chain: 97, campaign: 4, epoch: 1, digest, exactMatch: true, wrongEpochRejected: true }) + '\n',
);
