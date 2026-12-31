// Run after building the app for the documented deployment. Only --live permits external RPC reads.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { decodeFunctionData, encodeFunctionResult, multicall3Abi } from 'viem';
import { bscTestnet } from 'viem/chains';
import { commissionVaultAbi } from '../src/lib/abi/CommissionVault.ts';
import { mockConfidentialTokenAbi } from '../src/lib/abi/MockConfidentialToken.ts';
import snapshot from '../src/lib/claim-audit/snapshot.json' with { type: 'json' };

const { chromium } = createRequire(resolve('tmp/verifier-tools/package.json'))('playwright-core');
const live = process.argv.includes('--live');
const output = 'reports/claim-inspector';
await mkdir(output, { recursive: true });
const rows = snapshot.rows.filter((r) => r.id === '4');
const state = snapshot.states.find((s) => s.id === '4');
const { auditor } = rows.find((r) => r.kind === 'AuditorGranted').fields;
const { referralDeadline, claimDeadline } = rows[0].fields;
const viewContracts = [snapshot.context.vault, snapshot.context.token, bscTestnet.contracts.multicall3.address].map(
  (address) => address.toLowerCase(),
);

function call(data) {
  const abi = [...multicall3Abi, ...commissionVaultAbi, ...mockConfidentialTokenAbi];
  const { functionName, args } = decodeFunctionData({ abi, data });
  const member = state.members.find((m) => m.address === args?.[1]);
  const values = {
    decimals: 6,
    campaign: [
      state.organizer,
      state.verifier,
      auditor,
      false,
      false,
      BigInt(referralDeadline),
      BigInt(claimDeadline),
      1n,
    ],
    totals: [state.budget, state.funded, state.paid],
    promotersOf: state.members.map((m) => m.address),
    rateOf: member?.rate,
    paidTo: member?.paidTo,
    pendingReferralsOf: member?.pending,
  };
  const result =
    functionName === 'aggregate3'
      ? args[0].map(({ callData }) => ({ success: true, returnData: call(callData) }))
      : values[functionName];
  assert.notEqual(result, undefined, functionName);
  return encodeFunctionResult({ abi, functionName, result });
}

const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '0'], {
  cwd: resolve('app'),
  stdio: ['ignore', 'pipe', 'inherit'],
});
const ready = new Promise((ok, fail) => {
  const timer = setTimeout(() => fail(new Error('Local production server did not start.')), 30000);
  server.once('exit', () => {
    clearTimeout(timer);
    fail(new Error('Local Next.js process exited.'));
  });
  server.stdout.on('data', (chunk) => {
    const url = /http:\/\/127\.0\.0\.1:\d+/.exec(chunk.toString())?.[0];
    if (url) {
      clearTimeout(timer);
      ok(url);
    }
  });
});
let browser;
try {
  const url = await ready;
  browser = await chromium.launch(
    process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' },
  );
  const p = await browser.newPage({ viewport: { width: 1200, height: 950 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.setDefaultTimeout(live ? 45000 : 12000);
  let disconnected = false;
  await p.route('**/*', (route) => {
    const req = route.request();
    if (req.url().startsWith(url + '/api/activity') && !live) return route.fulfill({ json: { activity: [] } });
    if (req.url().startsWith(url + '/')) return route.continue();
    if (disconnected || req.method() !== 'POST') return route.abort();
    const body = req.postDataJSON();
    const calls = Array.isArray(body) ? body : [body];
    if (
      calls.some(
        (c) => !/^eth_(chainId|blockNumber|call|getCode|getBlockByNumber|getTransactionReceipt)$/.test(c.method),
      )
    ) {
      return route.abort();
    }
    if (live) return route.continue();
    if (calls.some((c) => c.method !== 'eth_call' || !viewContracts.includes(c.params[0].to.toLowerCase()))) {
      return route.abort();
    }
    try {
      const result = calls.map(({ id, params }) => ({ id, jsonrpc: '2.0', result: call(params[0].data) }));
      return route.fulfill({ json: Array.isArray(body) ? result : result[0] });
    } catch (error) {
      errors.push(error.message);
      return route.abort();
    }
  });

  const panel = p.getByRole('region', { name: 'Claim Inspector' });
  const button = (name) => panel.getByRole('button', { name, exact: true });
  async function download(id = '4') {
    const event = p.waitForEvent('download');
    await button('Export JSON').click();
    const file = await event;
    const text = await readFile(await file.path(), 'utf8');
    const data = JSON.parse(text);
    const expected = snapshot.rows.filter((r) => r.id === id);
    assert.equal(file.suggestedFilename(), `automata-claims-${id}-${data.block}.json`);
    assert.equal(data.campaignId, id);
    assert.equal(data.chain, 97);
    assert.equal(
      data.operations,
      expected.reduce((count, row) => count + row.ops.length, 0),
    );
    assert.equal(data.finalHandles, 3 + 3 * snapshot.states.find((s) => s.id === id).members.length);
    assert.deepEqual(
      data.receipts.map((r) => r.hash),
      expected.map((r) => r.hash),
    );
    assert.doesNotMatch(text, /inputProof|displayName|cUSDCMock|permit|plaintext/i);
    await writeFile(`${output}/campaign-${id}-${data.source}.json`, text);
    return data;
  }
  await p.goto(url + '/public/4');
  await button('Inspect claims').click();
  await panel.getByText(/Saved snapshot/).waitFor();
  const saved = await download();
  assert.equal(saved.source, 'saved');
  assert.equal(saved.block, snapshot.block);
  assert.equal(await panel.locator('details').count(), 5);
  assert.equal(await panel.locator('a').count(), 7);
  await panel.getByText('Trace the token transfer').click();
  await panel.getByText(saved.claims[0].sent, { exact: true }).first().waitFor();
  await button('Test altered copy').click();
  await panel.getByText(/Altered copy rejected/).waitFor();
  assert.deepEqual(await download(), saved);
  await panel.screenshot({ path: output + '/desktop.png' });
  await p.setViewportSize({ width: 360, height: 840 });
  await panel.screenshot({ path: output + '/mobile.png' });
  assert.ok(
    await panel.evaluate((el) => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= innerWidth),
  );
  process.stdout.write('Saved replay, six receipts, handle trace, altered copy, JSON and 360px layout passed.\n');
  async function recheck(id, archive) {
    await button('Check on BSC').click();
    await panel.getByText(/Live BSC check|No match confirmed/).waitFor({ timeout: 120000 });
    assert.equal(await panel.getByRole('alert').count(), 0, await panel.innerText());
    const checked = await download(id);
    assert.equal(checked.source, 'live');
    assert.deepEqual(checked.claims, archive.claims);
    process.stdout.write(
      `Campaign ${id} at block ${checked.block}, ${checked.receipts.length} receipts, ${checked.operations} operations, ${checked.finalHandles} handles. ${checked.history}\n`,
    );
  }
  if (live) {
    await recheck('4', saved);
    await panel.screenshot({ path: output + '/live.png' });
  }
  disconnected = true;
  await button('Check on BSC').click();
  await panel.getByRole('alert').waitFor();
  assert.equal(await button('Export JSON').count(), 0);
  await button('View saved snapshot').click();
  assert.deepEqual(await download(), saved);
  disconnected = false;
  process.stdout.write('Failed live check removed the export. Explicit saved replay restored it.\n');

  if (live) {
    for (const id of ['1', '3']) {
      await p.goto(url + '/public/' + id);
      await button('Inspect claims').click();
      await recheck(id, await download(id));
    }
  }

  // Simulate account discovery only. A signature request must fail this test.
  await p.addInitScript((address) => {
    window.methods = [];
    window.ethereum = {
      on: () => window.ethereum,
      removeListener: () => window.ethereum,
      async request({ method }) {
        window.methods.push(method);
        if (method === 'eth_chainId') return '0x61';
        if (method === 'eth_accounts' || method === 'eth_requestAccounts') return [address];
        throw new Error('Unexpected wallet action: ' + method);
      },
    };
  }, auditor);
  await p.goto(url + '/auditor/4');
  await p.getByRole('button', { name: 'Connect wallet' }).click();
  await p.getByText(/You have aggregate access/).waitFor();
  await button('Inspect claims').click();
  assert.deepEqual(await download(), saved);
  assert.deepEqual(await p.evaluate(() => window.methods.filter((m) => /sign|send/i.test(m))), []);
  assert.deepEqual(errors, []);
  process.stdout.write('Simulated aggregate auditor exported the same public report without signing.\n');
} finally {
  await browser?.close();
  server.kill();
}
