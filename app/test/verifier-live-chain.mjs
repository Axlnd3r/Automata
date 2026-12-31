import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { bscTestnet } from '@zama-fhe/sdk/chains';
import { createPublicClient, formatEther, getAddress, http, keccak256, parseEventLogs } from 'viem';
import { commissionVaultAbi as abi } from '../src/lib/abi/CommissionVault.ts';
import { AUTH_HEADERS, mutationDigest, verifierMessage } from '../src/lib/verifierAuth.ts';
import { actions, budget, id, organizer, promoters, runtime, token, vault } from './verifier-live-provider.mjs';

const config = parseEnv(readFileSync('app/.env.local', 'utf8'));
const rpc = createPublicClient({ transport: http(config.NEXT_PUBLIC_BSC_RPC_URL || bscTestnet.network) });
const read = (functionName, ...args) => rpc.readContract({ abi, address: vault, functionName, args });
const events = ['CampaignCreated', 'PromotersAdded', 'BatchRecorded'];
const file = 'reports/hosted-batch/chain.json';

export async function connectChain(record) {
  assert.equal(getAddress(config.NEXT_PUBLIC_VAULT_ADDRESS), vault);
  assert.equal(getAddress(config.NEXT_PUBLIC_TOKEN_ADDRESS), token);
  assert.equal(await rpc.getChainId(), 97);
  assert.equal(keccak256(await rpc.getCode({ address: vault })), runtime);
  assert.equal(await read('TOKEN'), token);
  const state = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { transactions: [] };
  const save = () => writeFileSync(file, JSON.stringify(state, null, 2) + '\n');
  let spent = 0n;

  async function receipt(entry, index) {
    const r = await rpc.waitForTransactionReceipt({ hash: entry.hash, timeout: 100000 });
    assert.equal(r.status, 'success');
    assert.equal(getAddress(r.from), organizer);
    assert.equal(getAddress(r.to), vault);
    const logs = parseEventLogs({ abi, logs: r.logs.filter((l) => getAddress(l.address) === vault), eventName: events[index] });
    assert.equal(logs.length, 1);
    assert.equal(logs[0].args.id, id);
    if (index === 2) assert.equal(logs[0].args.epoch, 1n);
    if (index === 1) assert.equal(logs[0].args.total, 2n);
    const tx = await rpc.getTransaction({ hash: entry.hash });
    assert.equal(keccak256(tx.input), entry.digest);
    assert.equal(tx.value, 0n);
    assert.equal(r.blockHash, tx.blockHash);
    const fee = r.gasUsed * r.effectiveGasPrice;
    spent += fee;
    assert.ok(spent <= budget);
    Object.assign(entry, { block: Number(r.blockNumber), gas: Number(r.gasUsed), fee: formatEther(fee) });
    state.totalGasCost = formatEther(spent);
    save();
    record('PASS ' + events[index] + ' campaign ' + id + ', gas ' + r.gasUsed + ', hash ' + entry.hash);
  }

  for (const [index, entry] of state.transactions.entries()) {
    assert.equal(entry.action, actions[index]);
    await receipt(entry, index);
  }
  async function checkpoint() {
    const count = state.transactions.length;
    if (!count) {
      assert.equal(await read('campaignCount'), id - 1n);
      return;
    }
    const [owner, verifier, , , , , , epoch] = await read('campaign', id);
    assert.equal(owner, organizer);
    assert.equal(verifier, organizer);
    assert.equal(epoch, count === 3 ? 1n : 0n);
    assert.deepEqual(await read('promotersOf', id), count >= 2 ? promoters : []);
  }
  await checkpoint();
  assert.ok(await rpc.getBalance({ address: organizer }) >= budget - spent);
  record('PASS chain 97, vault runtime, token, campaign checkpoint and gas budget');

  async function submit(signer, action, data) {
    const index = state.transactions.length;
    assert.equal(signer.address, organizer);
    assert.equal(actions[index], action);
    await checkpoint();
    const gasPrice = await rpc.getGasPrice();
    const estimate = await rpc.estimateGas({ account: organizer, to: vault, data });
    const gas = (estimate * 5n + 3n) / 4n;
    assert.ok(gasPrice > 0n && gasPrice <= 200_000_000n && gasPrice * gas + spent <= budget);
    const nonce = await rpc.getTransactionCount({ address: organizer, blockTag: 'pending' });
    const serializedTransaction = await signer.signTransaction({
      type: 'legacy', chainId: 97, gasPrice, gas, nonce, to: vault, data, value: 0n,
    });
    // Never automatically replace or resend an ambiguous transaction.
    const entry = { action, hash: keccak256(serializedTransaction), digest: keccak256(data) };
    state.transactions.push(entry);
    save();
    record('Submitting ' + action + ' ' + entry.hash);
    assert.equal(await rpc.sendRawTransaction({ serializedTransaction }), entry.hash);
    await receipt(entry, index);
    return entry.hash;
  }
  return { state, submit, checkpoint };
}

export async function signedApi(base, signer, action = 'list', confirmation) {
  const endpoint = base + '/api/registrations';
  const res = await fetch(base + '/api/nonce?address=' + signer.address, { redirect: 'error' });
  assert.equal(res.status, 200);
  const { nonce } = await res.json();
  assert.match(nonce, /^[a-f0-9]{32}$/);
  const digest = confirmation && mutationDigest(vault, 97, confirmation.ids, 1, confirmation.txHash);
  const signature = await signer.signMessage({ message: verifierMessage(vault, 97, id, action, nonce, digest) });
  const headers = {
    [AUTH_HEADERS.address]: signer.address, [AUTH_HEADERS.nonce]: nonce, [AUTH_HEADERS.signature]: signature,
    'content-type': 'application/json',
  };
  if (confirmation) {
    const body = JSON.stringify({ ...confirmation, epoch: 1, campaignId: String(id) });
    const result = await fetch(endpoint + '/batch', { method: 'POST', headers, body, redirect: 'error' });
    assert.equal(result.status, 200);
    return result.json();
  }
  const url = endpoint + '?campaignId=' + id;
  const options = { headers, redirect: 'error' };
  const result = await fetch(url, options);
  assert.equal(result.status, 200);
  assert.equal((await fetch(url, options)).status, 401);
  return result.json();
}
