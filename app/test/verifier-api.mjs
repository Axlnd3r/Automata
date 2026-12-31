// Real Route Handlers, signed messages and ABI decoding. RPC is simulated in all modes.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { buildSync } from 'esbuild';
import { encodeAbiParameters, encodeEventTopics, encodeFunctionData, keccak256, toHex } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';

import { runWithUpstash } from './verifier-upstash.mjs';

const signer = privateKeyToAccount(generatePrivateKey());
const address = signer.address;
const vault = '0x' + '1'.repeat(40);
const txHash = toHex(4, { size: 32 });
const blockHash = toHex(8, { size: 32 });
let epoch = 0n;
let timestamp = 100n;
let receipt;
let input;
const rpc = {
  getBlock: async () => ({ timestamp }),
  readContract: async ({ functionName }) =>
    functionName === 'isPromoter' ? true : [address, address, vault, false, false, 200n, 400n, epoch],
  getTransactionReceipt: async () => receipt,
  getTransaction: async () => ({ hash: txHash, blockHash, input }),
};
const memory = import.meta.main && process.argv.length === 2;
const { outputFiles } = buildSync({
  stdin: {
    contents: `
    export { GET as getNonce } from './app/api/nonce/route';
    export { GET as list, POST as register } from './app/api/registrations/route';
    export { POST as verify } from './app/api/registrations/verify/route';
    export { POST as reserve } from './app/api/registrations/reserve/route';
    export { POST as batch } from './app/api/registrations/batch/route';
    export { GET as activity, POST as log } from './app/api/activity/route';
    export { getStore } from './lib/redis';
    export { memoryStore } from './lib/memoryStore.test-helper';
    export * from './lib/verifierAuth';
    export { commissionVaultAbi } from './lib/contracts';
  `,
    resolveDir: resolve('app/src'),
  },
  alias: { '@': resolve('app/src') },
  write: false,
  bundle: true,
  platform: 'node',
  external: ['viem', 'viem/*', '@upstash/redis', '@upstash/ratelimit', '@zama-fhe/sdk/chains'],
  define: Object.fromEntries(
    Object.entries({
      NEXT_PUBLIC_CHAIN_ID: '97',
      NEXT_PUBLIC_VAULT_ADDRESS: vault,
      NEXT_PUBLIC_TOKEN_ADDRESS: vault,
      NEXT_PUBLIC_UNDERLYING_ADDRESS: vault,
      ...(memory && { UPSTASH_REDIS_REST_URL: 'https://redis.test', UPSTASH_REDIS_REST_TOKEN: 'mock' }),
    }).map(([k, v]) => ['process.env.' + k, JSON.stringify(v)]),
  ),
});
const mod = {};
const load = createRequire(import.meta.url);
new Function('module', 'require', outputFiles[0].text)(mod, (name) => {
  if (name === 'viem') return { ...load(name), createPublicClient: () => rpc };
  if (memory && name === '@upstash/redis')
    return {
      Redis: class {
        constructor() {
          return mod.exports.memoryStore();
        }
      },
    };
  return load(name);
});
const api = mod.exports;
const base = 'https://automata.test/api/';
const id = 4n;
async function auth(action, payload) {
  const nonce = await checked(await api.getNonce(new Request(base + 'nonce?address=' + address)), 200);
  const digest =
    payload &&
    api.mutationDigest(vault, 97, payload.ids, payload.epoch, payload.digest ?? payload.txHash, payload.previous);
  const signature = await signer.signMessage({ message: api.verifierMessage(vault, 97, id, action, nonce.nonce, digest) });
  return { 'x-automata-address': address, 'x-automata-nonce': nonce.nonce, 'x-automata-signature': signature };
}
async function checked(response, expected) {
  const json = await response.json();
  assert.equal(response.status, expected, `Expected HTTP ${expected}, received ${response.status}.`);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  return json;
}
const list = async () =>
  checked(await api.list(new Request(base + 'registrations?campaignId=4', { headers: await auth('list') })), 200);
const post = async (action, payload, status = 200, signed = payload) =>
  checked(
    await api[action](
      new Request(base + action, {
        method: 'POST',
        headers: ['register', 'log'].includes(action) ? {} : await auth(action, signed),
        body: JSON.stringify({ ...payload, campaignId: '4' }),
      }),
    ),
    status,
  );

async function scenario() {
  await checked(await api.list(new Request(base + 'registrations?campaignId=4')), 401);
  const ids = [];
  for (let i = 0; i < 5; i++) {
    const created = await post('register', { displayName: 'Test ' + i, promoter: address }, 201);
    assert.deepEqual(Object.keys(created), ['id']);
    ids.push(created.id);
  }
  assert.equal(new Set(ids).size, 5);
  const headers = await auth('list');
  const read = () => api.list(new Request(base + 'registrations?campaignId=4', { headers }));
  const response = await read();
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const pending = (await checked(response, 200)).registrations;
  assert.equal(pending.length, 5);
  assert.ok(pending.every((r) => r.status === 'pending'));
  await checked(await read(), 401);
  await post('verify', { ids });
  assert.ok((await list()).registrations.every((r) => r.status === 'verified'));
  const abi = api.commissionVaultAbi;
  const data = encodeFunctionData({
    abi,
    functionName: 'recordBatch',
    args: [id, 1n, [toHex(1, { size: 32 })], '0x1234'],
  });
  const request = { ids, epoch: 1, digest: keccak256(data) };
  await post('reserve', { ...request, ids: [...ids].reverse() }, 401, request);
  await post('reserve', { ...request, epoch: 2 }, 409);
  await post('reserve', { ...request, ids: [ids[0], ids[0]] }, 400);
  await post('reserve', request);
  await post('reserve', request, 409);
  assert.deepEqual((await list()).reservation.ids, ids);
  const confirm = { ids, epoch: 1, txHash };
  epoch = 1n;
  timestamp = 201n;
  const log = {
    address: vault,
    topics: encodeEventTopics({ abi, eventName: 'BatchRecorded', args: { id } }),
    data: encodeAbiParameters([{ type: 'uint64' }], [epoch]),
  };
  receipt = { status: 'reverted', transactionHash: txHash, blockHash, to: vault, from: address, logs: [log] };
  await post('batch', confirm, 400);
  receipt.status = 'success';
  receipt.from = vault;
  await post('batch', confirm, 400);
  receipt.from = address;
  await post('batch', { ...confirm, epoch: 2 }, 400);
  input = '0xabcd';
  await post('batch', confirm, 409);
  assert.deepEqual((await list()).reservation.ids, ids);
  input = data;
  const done = await post('batch', confirm);
  assert.equal(done.registrations.length, 5);
  assert.ok(done.registrations.every((r) => r.epoch === 1 && r.status === 'batched'));
  assert.deepEqual(await post('batch', confirm), done);
  assert.equal((await list()).reservation, undefined);
  await post('reserve', { ...request, epoch: 2 }, 409);
  const event = { kind: 'recordBatch', txHash };
  assert.deepEqual(await post('log', event), { logged: true });
  assert.deepEqual(await post('log', event), { logged: false });
  const feed = await api.activity(new Request(base + 'activity?campaignId=4'));
  assert.deepEqual(await checked(feed, 200), { activity: [{ ...event, at: Number(timestamp) }] });
  process.stdout.write(
    'Verified 5 signups, unsigned and replayed requests rejected, request binding, stale epoch, duplicate IDs, ' +
    'competing reservation, receipt checks, retry after deadline, idempotent confirmation and activity. ' +
    'Simulated RPC. No transaction sent.\n',
  );
}

export async function checkLocalRedis(url, token) {
  assert.match(url, /^http:\/\/127\.0\.0\.1:\d+$/);
  process.env.UPSTASH_REDIS_REST_URL = url;
  process.env.UPSTASH_REDIS_REST_TOKEN = token;
  await runWithUpstash(api.getStore(), scenario, 'Local Redis with a test REST adapter');
}

if (import.meta.main) {
  if (memory) {
    await scenario();
  } else {
    assert.deepEqual(process.argv.slice(2), ['--hosted'], 'Use --hosted with a dedicated Upstash test database.');
    const url = process.env.UPSTASH_REDIS_REST_URL ?? '';
    if (!/^https:\/\/[a-z0-9-]+\.upstash\.io\/?$/i.test(url) || !process.env.UPSTASH_REDIS_REST_TOKEN?.trim()) {
      throw new Error('Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN for a dedicated Upstash test database.');
    }
    await runWithUpstash(api.getStore(), scenario, 'Hosted Upstash');
  }
}
