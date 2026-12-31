import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { encodeAbiParameters, getAddress, isHash, keccak256, type Abi, type Hex } from 'viem';
import { bscTestnet } from '@zama-fhe/sdk/chains';
import { check } from '../../app/src/lib/claim-audit/trace.ts';
import type { Source } from '../../app/src/lib/claim-audit/rpc.ts';

const read = (path: string) => readFileSync(path, 'utf8');
const dir = 'ignition/deployments/chain-97';
const deployment = 'CommissionVaultModule#CommissionVault';
const load = createRequire(import.meta.url);
const addressBook = JSON.parse(read(join(dir, 'deployed_addresses.json'))) as Record<string, string>;
const vault = getAddress(addressBook[deployment]);
const journal: { constructorArgs?: string[] }[] = read(join(dir, 'journal.jsonl'))
  .trim()
  .split(/\r?\n/)
  .map((s) => JSON.parse(s) as { constructorArgs?: string[] });
const token = getAddress(journal.find((x) => x.constructorArgs)?.constructorArgs?.[0] ?? '');
const config = read('node_modules/@fhevm/solidity/config/ZamaConfig.sol');
const executor = getAddress(
  /CoprocessorAddress:\s*(0x[0-9a-fA-F]{40})/.exec(config.split('function _getBscTestnetConfig()')[1])?.[1] ?? '',
);
const artifact = JSON.parse(read(join(dir, 'artifacts', deployment + '.json'))) as {
  deployedBytecode: Hex;
  immutableReferences: Record<string, { start: number; length: number }[]>;
};
const refs = Object.values(artifact.immutableReferences);
check(refs.length === 1 && refs[0].length > 0, 'expected a single token immutable');
let runtimeCode = artifact.deployedBytecode;
for (const { start, length } of refs[0]) {
  check(length === 32, 'invalid immutable size');
  const word = encodeAbiParameters([{ type: 'address' }], [token]).slice(2);
  const offset = 2 + 2 * start;
  runtimeCode = `0x${runtimeCode.slice(2, offset)}${word}${runtimeCode.slice(offset + 64)}`;
}

const executorAbi = load('@fhevm/host-contracts-cleartext/abi/CleartextFHEVMExecutor.json') as Abi;
export const source: Source = {
  context: { vault, token, executor, chain: 97, runtime: keccak256(runtimeCode) },
  executorAbi: executorAbi.filter((item) => item.type === 'event'),
  url: bscTestnet.network,
};
export const hashes = [
  ...new Set(
    Array.from(read('docs/EVIDENCE.md').matchAll(/testnet\.bscscan\.com\/tx\/(0x[a-fA-F0-9]{64})/g), (m) => m[1]),
  ),
].filter(isHash);
