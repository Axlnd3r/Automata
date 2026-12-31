// Opt-in BSC testnet campaign 5 only. See docs/submission/VERIFIER.md.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { bscTestnet } from '@zama-fhe/sdk/chains';
import { Redis } from '@upstash/redis';
import { privateKeyToAccount } from 'viem/accounts';
import { attachWallet } from './wallet-live-provider.mjs';
import { attachOrganizer, id, organizer, promoters } from './verifier-live-provider.mjs';
import { connectChain, signedApi } from './verifier-live-chain.mjs';

const { chromium } = createRequire(resolve('tmp/verifier-tools/package.json'))('playwright-core');
const dir = 'reports/hosted-batch';
mkdirSync(dir, { recursive: true });
function record(line) {
  appendFileSync(dir + '/run.log', new Date().toISOString() + ' ' + line + '\n');
  process.stdout.write(line + '\n');
}
let stage = 'preflight';
let browser;
let server;
let base;
let relayerReads = 0;
const guests = ['Maple', 'Oak', 'Willow', 'Ash', 'Cedar'];
const button = (page, name) => page.getByRole('button', { name, exact: true });
const expectedGuest = (row, i) => row.displayName === guests[i] && row.promoter === promoters[i % 2];

async function launch() {
  const env = parseEnv(readFileSync('app/.env', 'utf8'));
  assert.match(env.UPSTASH_REDIS_REST_URL, /^https:\/\/[a-z0-9-]+\.upstash\.io\/?$/);
  const db = new Redis({ url: env.UPSTASH_REDIS_REST_URL, token: env.UPSTASH_REDIS_REST_TOKEN });
  assert.equal(await db.ping(), 'PONG');
  server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '0'], {
    cwd: resolve('app'), stdio: ['ignore', 'pipe', 'ignore'],
    env: { ...process.env, ...env },
  });
  base = await new Promise((ok, fail) => {
    const timer = setTimeout(() => fail(new Error('Check the production build.')), 30000);
    server.once('exit', () => { clearTimeout(timer); fail(new Error('Next.js exited.')); });
    server.stdout.on('data', (chunk) => {
      const url = /http:\/\/127\.0\.0\.1:\d+/.exec(chunk.toString())?.[0];
      if (url) { clearTimeout(timer); ok(url); }
    });
  });
  assert.equal((await fetch(base + '/api/activity?campaignId=' + id)).status, 200);
  assert.equal((await fetch(base + '/api/registrations?campaignId=' + id)).status, 401);
  browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
  record('PASS hosted Redis PONG, activity 200, unsigned list 401');
  return db;
}

async function openPage() {
  const page = await browser.newPage({ timezoneId: 'UTC' });
  page.setDefaultTimeout(120000);
  page.on('response', (response) => {
    const url = new URL(response.url());
    if (url.origin === base && url.pathname.startsWith('/api/')) {
      record(response.request().method() + ' ' + url.pathname + ' HTTP ' + response.status());
    } else if (url.origin === new URL(bscTestnet.relayerUrl).origin && response.request().method() !== 'OPTIONS') {
      const kind = url.pathname.includes('user-decrypt') ? 'user-decrypt' : 'SDK';
      if (kind === 'user-decrypt' && response.status() === 200) relayerReads++;
      record('Zama ' + kind + ' ' + response.request().method() + ' HTTP ' + response.status());
    }
  });
  page.on('pageerror', (e) => record('Browser exception ' + e.name + ' during ' + stage));
  return page;
}

async function login(page, path, address) {
  await page.goto(base + path);
  await button(page, 'Connect wallet').click();
  await page.locator('header [title="' + address + '"]').waitFor();
}

async function setup(page, auth, state) {
  if (!state.transactions.length) {
    stage = 'createCampaign';
    const now = Math.floor(Date.now() / 60000) * 60;
    auth.deadlines = [7, 14].map((days) => BigInt(now + days * 86400));
    for (const [i, name] of ['referralDeadline', 'claimDeadline'].entries()) {
      await page.locator('#' + name).fill(new Date(Number(auth.deadlines[i]) * 1000).toISOString().slice(0, 16));
    }
    auth.write = stage;
    await button(page, 'Create campaign').click();
    await page.waitForURL(base + '/organizer/' + id, { timeout: 140000 });
  }
  if (state.transactions.length === 1) {
    stage = 'addPromoters';
    await page.getByText(/20 promoter slots left/).waitFor();
    for (const [i, address] of promoters.entries()) {
      if (i) await button(page, 'Add another').click();
      await page.getByLabel('Promoter ' + (i + 1) + ' address').fill(address);
      await page.getByLabel('Promoter ' + (i + 1) + ' rate per signup').fill(String(i + 2));
    }
    auth.write = stage;
    await button(page, 'Encrypt rates and add').click();
    await page.getByText('Promoters added.', { exact: false }).waitFor();
  }
}

async function register(signer) {
  stage = 'registration';
  const before = await signedApi(base, signer);
  assert.ok(before.registrations.length <= 5 && before.registrations.every(expectedGuest));
  if (before.registrations.length < 5) {
    const visitor = await openPage();
    for (let i = before.registrations.length; i < 5; i++) {
      await visitor.goto(base + '/e/' + id + '?ref=' + promoters[i % 2], { waitUntil: 'networkidle' });
      await visitor.locator('#displayName').fill(guests[i]);
      await button(visitor, 'Register').click();
      await visitor.getByText('You are registered.', { exact: false }).waitFor();
    }
    await visitor.close();
  }
  const sheet = await signedApi(base, signer);
  assert.equal(sheet.registrations.length, 5);
  assert.ok(sheet.registrations.every(expectedGuest));
  record('PASS five synthetic signups in promoter order, replayed list signature rejected');
  return sheet;
}

async function batch(page, auth, state, sheet) {
  stage = 'verifier list';
  auth.selection = sheet.registrations.map((r) => r.id);
  await page.getByRole('tab', { name: 'Verifier', exact: true }).click();
  auth.expected = 'list';
  await button(page, 'Load registrations').click();
  await page.getByText(/1\. Verify signups/).waitFor();
  if (state.transactions.length === 3 && sheet.reservation) {
    stage = 'receipt recovery';
    await page.getByLabel('Batch transaction hash').fill(state.transactions[2].hash);
    auth.expected = 'batch';
    await button(page, 'Retry marking as batched').click();
  } else if (state.transactions.length < 3) {
    assert.equal(sheet.reservation, undefined);
    if (sheet.registrations.every((r) => r.status === 'pending')) {
      stage = 'verification';
      for (const guest of guests) await page.getByRole('checkbox', { name: new RegExp(guest) }).check();
      auth.expected = 'verify';
      await button(page, 'Verify selected (5)').click();
    }
    stage = 'recordBatch';
    const send = button(page, 'Encrypt and send batch (5 signups)');
    await send.waitFor();
    auth.expected = 'reserve';
    auth.write = stage;
    await send.click();
    await page.getByText(/Epoch 1 recorded\./).waitFor();
  }
  stage = 'batch confirmation';
  await page.getByText(/5 signups already counted/).waitFor();
  assert.ok(await button(page, 'Encrypt and send batch (0 signups)').isDisabled());
  record('PASS verifier shows five batched signups and disables a duplicate send');
}

async function reconcile(signer, state, auth, db) {
  stage = 'receipt and hosted state';
  const after = await signedApi(base, signer);
  assert.equal(after.reservation, undefined);
  assert.deepEqual(after.registrations.map((r) => r.id), auth.selection);
  assert.ok(after.registrations.every((r) => r.status === 'batched' && r.epoch === 1));
  const txHash = state.transactions[2].hash;
  const proof = await db.hget('reg:' + id, '@epoch:1');
  assert.equal(proof.hash, txHash);
  assert.equal(proof.digest, state.transactions[2].digest);
  const again = await signedApi(base, signer, 'batch', { ids: auth.selection, txHash });
  assert.deepEqual(again.registrations, after.registrations);
  const { activity } = await (await fetch(base + '/api/activity?campaignId=' + id)).json();
  assert.deepEqual(activity.map((a) => a.txHash).reverse(), state.transactions.map((t) => t.hash));
  record('PASS Redis epoch and calldata digest match BSC, confirmation is idempotent, three public activities');
}

async function reveal(accounts) {
  const page = await openPage();
  const wallet = await attachWallet(page, base, accounts, record, id);
  await login(page, '/promoter/' + id, accounts[0].address);
  const main = page.getByRole('main');
  const row = main.getByText('Verified referrals not yet paid', { exact: true }).locator('..');
  for (const index of [0, 1, 0]) {
    stage = 'promoter ' + (index ? 'B' : 'A') + ' decryption';
    if (relayerReads) await wallet.switchTo(index);
    await main.getByText(new RegExp('ref=' + accounts[index].address)).waitFor();
    await button(row, 'Reveal').waitFor();
    assert.equal(await main.locator('.tabular-nums').count(), 0);
    const before = relayerReads;
    await wallet.allowPermit(async () => {
      await button(row, 'Reveal').click();
      await row.getByText(index ? '2' : '3', { exact: true }).waitFor();
    });
    assert.ok(relayerReads > before);
    record('PASS ' + stage + ', locked before click, expected fixture count matched');
  }
  assert.equal(wallet.stats().blocked, 0);
  record('PASS A to B to A, scoped permits ' + wallet.stats().signed + ', relayer reads ' + relayerReads);
}

try {
  const chain = await connectChain(record);
  const db = await launch();
  const { default: hre } = await import('hardhat');
  const network = hre.config.networks.bscTestnet;
  assert.ok(process.stdin.isTTY && hre.globalOptions.network === 'bscTestnet' && network.chainId === 97);
  stage = 'keystore unlock';
  process.title = 'Automata - campaign 5 - BSC testnet only';
  record('Unlock Hardhat locally. Campaign 5 only. No transfers. Maximum total 0.0006 tBNB for gas.');
  const accounts = [];
  for (const [i, address] of [organizer, ...promoters].entries()) {
    const signer = privateKeyToAccount(await network.accounts[i].getHexString());
    assert.equal(signer.address, address);
    accounts.push(signer);
  }
  record('PASS project organizer and both promoters match the documented signers');
  const page = await openPage();
  const auth = await attachOrganizer(page, base, accounts[0], chain.state,
    (action, data) => chain.submit(accounts[0], action, data), record);
  stage = 'organizer connection';
  await login(page, '/organizer' + (chain.state.transactions.length ? '/' + id : ''), organizer);
  await setup(page, auth, chain.state);
  await chain.checkpoint();
  const sheet = await register(accounts[0]);
  await batch(page, auth, chain.state, sheet);
  await chain.checkpoint();
  await reconcile(accounts[0], chain.state, auth, db);
  await reveal(accounts.slice(1));
  record('DONE campaign ' + id + ', epoch 1, five signups, fees ' + chain.state.totalGasCost + ' tBNB');
} catch (error) {
  const code = /\bHHE\d+\b/.exec(error.message)?.[0];
  const line = error.stack?.match(/verifier-live[^:]*\.mjs:\d+/)?.[0];
  record('FAIL ' + stage + ' ' + error.name + ' ' + (code ?? '') + ' ' + (line ?? '') + '. Check last confirmed receipt before resuming.');
  process.exitCode = 1;
} finally {
  await browser?.close();
  server?.kill();
}
