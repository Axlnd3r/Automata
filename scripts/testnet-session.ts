import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

import {
  isRetryable,
  MemoryStorage,
  NoCiphertextError,
  NotEntitledError,
  retryAfterSeconds,
  ZamaSDK,
} from '@zama-fhe/sdk';
import { bscTestnet, type FheChain } from '@zama-fhe/sdk/chains';
import { node } from '@zama-fhe/sdk/node';
import { createConfig } from '@zama-fhe/sdk/viem';
import { config } from 'hardhat';
import {
  type Address,
  createPublicClient,
  createWalletClient,
  formatUnits,
  getAddress,
  getContract,
  type Hex,
  http,
  isHex,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { bscTestnet as viemBscTestnet } from 'viem/chains';

import { commissionVaultAbi } from '../app/src/lib/abi/CommissionVault.js';
import { mockConfidentialTokenAbi } from '../app/src/lib/abi/MockConfidentialToken.js';

/** cUSDCMock on BSC testnet (BLUEPRINT section 3). */
export const TOKEN = getAddress('0xbD875FBC6048461f703691793049Da082CeF9e78');
export const EXPLORER = 'https://testnet.bscscan.com';
export const DAY = 86_400n;
const DECRYPT_TIMEOUT_MS = 180_000;
const ROLES = ['organizer', 'promoter A', 'promoter B', 'auditor'] as const;

export const print = (line: string) => process.stdout.write(`${line}\n`);

export function decryptedInteger(label: string, value: unknown): bigint {
  // The SDK returns euint32 counts as numbers and euint64 token amounts as bigints.
  if (typeof value === 'bigint' && value >= 0n) return value;
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) return BigInt(value);
  throw new Error(`${label}: expected an unsigned integer. Check the handle and SDK result type.`);
}

type EvidenceRow = { step: string; label: string; hash: Hex | null; gasUsed: bigint | null; result: string };

async function readVaultAddress(root: string): Promise<Address> {
  const file = path.join(root, 'ignition', 'deployments', 'chain-97', 'deployed_addresses.json');
  let deployed: unknown;
  try {
    deployed = JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    throw new Error(`Cannot read ${file}. Deploy first with "npm run deploy:bscTestnet".`, { cause: error });
  }
  const key = 'CommissionVaultModule#CommissionVault';
  const address = typeof deployed === 'object' && deployed !== null && key in deployed ? deployed[key] : undefined;
  if (typeof address !== 'string') throw new Error(`${file} has no ${key}. Deploy with "npm run deploy:bscTestnet".`);
  return getAddress(address);
}

// A mined receipt does not mean the coprocessor has produced the ciphertext yet, so transient
// relayer errors are retried with backoff until a fixed deadline instead of sleeping blindly.
export async function untilDecryptable<T>(label: string, read: () => Promise<T>): Promise<T> {
  const deadline = Date.now() + DECRYPT_TIMEOUT_MS;
  for (let attempt = 1; ; attempt++) {
    try {
      return await read();
    } catch (error) {
      const transient = isRetryable(error) || error instanceof NoCiphertextError;
      const waitMs = (retryAfterSeconds(error) ?? Math.min(2 ** attempt, 15)) * 1000;
      if (!transient || Date.now() + waitMs > deadline) {
        throw new Error(`${label}: not decryptable after ${String(attempt)} attempt(s).`, { cause: error });
      }
      print(`    ${label}: not decryptable yet, retry ${String(attempt)} in ${String(waitMs / 1000)}s`);
      await sleep(waitMs);
    }
  }
}

/**
 * Connects to BSC testnet with the four keystore accounts from hardhat.config.ts (D-010), one
 * ZamaSDK per account, and the deployed vault. Private keys stay in memory and are never printed.
 */
export async function openSession() {
  if (!('bscTestnet' in config.networks)) throw new Error('hardhat.config.ts has no bscTestnet network.');
  const network = config.networks.bscTestnet;
  if (network.type !== 'http' || !Array.isArray(network.accounts) || network.accounts.length < ROLES.length) {
    throw new Error('bscTestnet needs four accounts in hardhat.config.ts: organizer, promoter A, promoter B, auditor.');
  }
  const accounts = network.accounts;
  const rpcUrl = await network.url.getUrl();
  const transport = http(rpcUrl);
  const publicClient = createPublicClient({ chain: viemBscTestnet, transport });
  const fheChain = { ...bscTestnet, network: rpcUrl } as const satisfies FheChain;
  const vault = await readVaultAddress(config.paths.root);

  const vaultToken = await publicClient.readContract({
    address: vault,
    abi: commissionVaultAbi,
    functionName: 'TOKEN',
  });
  if (getAddress(vaultToken) !== TOKEN) throw new Error(`Vault ${vault} uses token ${vaultToken}, not cUSDCMock.`);
  const decimals = await publicClient.readContract({
    address: TOKEN,
    abi: mockConfidentialTokenAbi,
    functionName: 'decimals',
  });

  function createActor(name: string, key: Hex) {
    const account = privateKeyToAccount(key);
    const wallet = createWalletClient({ account, chain: viemBscTestnet, transport });
    const sdk = new ZamaSDK(
      createConfig({
        chains: [fheChain],
        publicClient,
        walletClient: wallet,
        storage: new MemoryStorage(),
        relayers: { [fheChain.id]: node() },
      }),
    );
    const vaultContract = getContract({
      address: vault,
      abi: commissionVaultAbi,
      client: { public: publicClient, wallet },
    });
    return { name, address: account.address, wallet, sdk, vault: vaultContract };
  }
  type Actor = ReturnType<typeof createActor>;

  async function actorAt(index: number): Promise<Actor> {
    const role = ROLES[index];
    const key = await accounts.at(index)?.getHexString();
    if (!key || !isHex(key)) throw new Error(`The ${role} private key is missing or not 0x-prefixed hex.`);
    return createActor(role, key);
  }
  const organizer = await actorAt(0);
  const promoterA = await actorAt(1);
  const promoterB = await actorAt(2);
  const auditor = await actorAt(3);
  const actors = [organizer, promoterA, promoterB, auditor];

  const evidence: EvidenceRow[] = [];

  async function confirm(step: string, label: string, hash: Hex) {
    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    if (receipt.status !== 'success') throw new Error(`${label} reverted: ${EXPLORER}/tx/${hash}`);
    print(`  ${label}: ${EXPLORER}/tx/${hash} (gasUsed ${String(receipt.gasUsed)})`);
    evidence.push({ step, label, hash, gasUsed: receipt.gasUsed, result: '' });
    return receipt;
  }

  function note(result: string) {
    const last = evidence.at(-1);
    if (last) last.result = last.result ? `${last.result}; ${result}` : result;
  }

  function record(step: string, label: string, result: string) {
    evidence.push({ step, label, hash: null, gasUsed: null, result });
  }

  async function decrypt(who: Actor, label: string, handle: Hex, contractAddress: Address = vault) {
    const values = await untilDecryptable(label, () =>
      who.sdk.decryption.decryptValues([{ encryptedValue: handle, contractAddress }]),
    );
    return decryptedInteger(label, values[handle]);
  }

  async function expectNotEntitled(who: Actor, label: string, handle: Hex) {
    try {
      await who.sdk.decryption.decryptValues([{ encryptedValue: handle, contractAddress: vault }]);
    } catch (error) {
      if (error instanceof NotEntitledError) {
        print(`    ${label}: refused (NotEntitledError)`);
        return;
      }
      throw new Error(`${label}: expected NotEntitledError.`, { cause: error });
    }
    throw new Error(`${label}: decryption succeeded but the ACL should refuse it.`);
  }

  function printEvidence() {
    print('\nEvidence rows for docs/EVIDENCE.md:');
    for (const row of evidence) {
      const tx = row.hash ? `[${row.hash}](${EXPLORER}/tx/${row.hash})` : 'n/a';
      const gas = row.gasUsed === null ? 'n/a' : String(row.gasUsed);
      print(`| ${row.step} | ${row.label} | ${tx} | ${gas} | ${row.result} |`);
    }
  }

  function close() {
    for (const actor of actors) actor.sdk.terminate();
  }

  return {
    publicClient,
    vault,
    organizer,
    promoterA,
    promoterB,
    auditor,
    unit: 10n ** BigInt(decimals),
    fmt: (value: bigint) => `${formatUnits(value, decimals)} cUSDCMock`,
    confirm,
    note,
    record,
    decrypt,
    expectNotEntitled,
    printEvidence,
    close,
  };
}

export type Session = Awaited<ReturnType<typeof openSession>>;
export type Actor = Session['organizer'];
