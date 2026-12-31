// A signing boundary for the dedicated testnet organizer. No arbitrary RPC or token transfers.
import assert from 'node:assert/strict';
import { decodeFunctionData, encodeFunctionData, getAddress, hexToString, keccak256 } from 'viem';
import { commissionVaultAbi as abi } from '../src/lib/abi/CommissionVault.ts';
import { mutationDigest, verifierMessage } from '../src/lib/verifierAuth.ts';
import snapshot from '../src/lib/claim-audit/snapshot.json' with { type: 'json' };

const fixture = snapshot.states.find((s) => s.id === '4');
export const organizer = fixture.organizer;
export const promoters = fixture.members.slice(0, 2).map((p) => p.address);
export const { vault, token, runtime } = snapshot.context;
export const id = 5n;
export const budget = 600_000_000_000_000n;
export const actions = ['createCampaign', 'addPromoters', 'recordBatch'];

export function checkCall(tx, expected, deadlines, selection, reservation) {
  assert.equal(getAddress(tx.from), organizer);
  assert.equal(getAddress(tx.to), vault);
  assert.equal(Number(tx.chainId ?? 97), 97);
  assert.equal(BigInt(tx.value ?? 0), 0n);
  const { functionName, args } = decodeFunctionData({ abi, data: tx.data });
  assert.ok(actions.includes(expected));
  assert.equal(functionName, expected);
  assert.equal(encodeFunctionData({ abi, functionName, args }), tx.data);
  if (expected === 'createCampaign') {
    assert.deepEqual(args, [organizer, ...deadlines]);
    const now = BigInt(Math.floor(Date.now() / 1000));
    assert.ok(args[1] > now && args[2] > args[1] && args[2] < now + 15n * 86400n);
    return;
  }
  assert.equal(args[0], id);
  assert.equal(args[2].length, 2);
  assert.notEqual(args[3], '0x');
  if (expected === 'addPromoters') {
    assert.deepEqual(args[1], promoters);
  } else {
    assert.equal(args[1], 1n);
    assert.equal(new Set(selection).size, 5);
    assert.equal(mutationDigest(vault, 97, selection, 1, keccak256(tx.data)), reservation);
  }
}

export async function attachOrganizer(page, base, signer, state, send, record) {
  assert.equal(signer.address, organizer);
  let connected = false;
  let signing = false;
  const auth = { selection: [], expected: undefined };
  await page.exposeBinding('testOrganizer', async ({ frame }, method, params) => {
    try {
      assert.equal(frame, page.mainFrame());
      assert.ok([base + '/organizer', base + '/organizer/' + id].includes(frame.url()));
      if (method === 'eth_requestAccounts') connected = true;
      if (method === 'eth_requestAccounts' || method === 'eth_accounts') return connected ? [organizer] : [];
      if (method === 'eth_chainId') return '0x61';
      if (method === 'wallet_requestPermissions') return [{ parentCapability: 'eth_accounts' }];
      assert.ok(connected && !signing);
      if (method === 'personal_sign') {
        const message = hexToString(params[0]);
        const nonce = message.match(/\nNonce: ([a-f0-9]{32})\n/)?.[1];
        const digest = message.match(/\nRequest digest: (0x[a-f0-9]{64})\n/)?.[1];
        const action = auth.expected;
        assert.equal(frame.url(), base + '/organizer/' + id);
        assert.equal(getAddress(params[1]), organizer);
        assert.ok(nonce && ['list', 'verify', 'reserve', 'batch'].includes(action));
        assert.equal(message, verifierMessage(vault, 97, id, action, nonce, digest));
        if (action === 'list') assert.equal(digest, undefined);
        if (action === 'verify') assert.equal(digest, mutationDigest(vault, 97, auth.selection));
        if (action === 'reserve') {
          assert.ok(digest);
          auth.reservation = digest;
        }
        if (action === 'batch') {
          const hash = state.transactions[2]?.hash;
          assert.ok(hash);
          assert.equal(digest, mutationDigest(vault, 97, auth.selection, 1, hash));
        }
        auth.expected = undefined;
        record('Verifier signature for ' + action);
        return signer.signMessage({ message });
      }
      assert.equal(method, 'eth_sendTransaction');
      assert.ok(auth.write);
      const action = auth.write;
      auth.write = undefined;
      checkCall(params[0], action, auth.deadlines, auth.selection, auth.reservation);
      assert.equal(action, actions[state.transactions.length]);
      signing = true;
      try {
        const hash = await send(action, params[0].data);
        if (action === 'recordBatch') auth.expected = 'batch';
        return hash;
      } finally {
        signing = false;
      }
    } catch (error) {
      record('STOP organizer request failed (' + error.name + '). Check the last receipt and the expected action.');
      throw new Error('Test wallet stopped. Check transaction scope and the local receipt log.');
    }
  });
  await page.addInitScript(() => {
    const handlers = new Map();
    window.ethereum = {
      request: ({ method, params }) => window.testOrganizer(method, params),
      on(event, fn) {
        if (!handlers.has(event)) handlers.set(event, new Set());
        handlers.get(event).add(fn);
        return this;
      },
      removeListener(event, fn) {
        handlers.get(event)?.delete(fn);
      },
    };
  });
  return auth;
}
