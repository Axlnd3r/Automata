// Run from the repository root. See docs/submission/WALLET.md for the keystore and browser setup.
import { spawn } from 'node:child_process';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { bscTestnet } from '@zama-fhe/sdk/chains';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { attachWallet, productionOrigin, promoterA, promoterB } from './wallet-live-provider.mjs';
import { checkReferrals } from './wallet-live-referrals.mjs';

const probe = process.argv.includes('--probe');
const { chromium } = createRequire(resolve('tmp/verifier-tools/package.json'))('playwright-core');
const target = process.env.AUTOMATA_WALLET_TARGET ?? 'local';
if (!['local', 'production'].includes(target)) throw new Error('Use local or production for AUTOMATA_WALLET_TARGET.');
const production = target === 'production';
const dir = production ? 'reports/wallet-production' : 'reports/wallet-live';
mkdirSync(dir, { recursive: true });
const file = dir + (probe ? '/probe.log' : '/promoters.log');
writeFileSync(file, new Date().toISOString() + '\n');
const record = (line) => {
  appendFileSync(file, line + '\n');
  process.stdout.write(line + '\n');
};
let stage = 'initialization';
const check = (ok, label) => {
  if (!ok) throw new Error(label);
  record('PASS ' + label);
};

async function signers() {
  if (probe) return [privateKeyToAccount(generatePrivateKey())];
  const { default: hre } = await import('hardhat');
  const chain = hre.config.networks.bscTestnet;
  if (!process.stdin.isTTY || hre.globalOptions.network !== 'bscTestnet' || chain.chainId !== 97) {
    throw new Error('Run the documented Hardhat command in a private terminal.');
  }
  stage = 'Hardhat keystore unlock';
  process.title = 'Automata T8 - ' + target + ' decryption only';
  record('Unlock Hardhat locally for promoter A and B. No transactions. Do not paste the password into chat.');
  const a = privateKeyToAccount(await chain.accounts[1].getHexString());
  stage = 'promoter B key resolution';
  const b = privateKeyToAccount(await chain.accounts[2].getHexString());
  stage = 'project account identity check';
  check(a.address === promoterA.address && b.address === promoterB.address, 'Project signers match the campaign 4 roster');
  return [a, b];
}

async function watchRelayer(page) {
  const origin = new URL(bscTestnet.relayerUrl).origin;
  const statuses = [];
  page.on('response', async (response) => {
    const url = new URL(response.url());
    const method = response.request().method();
    if (url.origin !== origin || !/\/user-decrypt(\/|$)/.test(url.pathname) || method === 'OPTIONS') return;
    statuses.push(response.status());
    record('Zama user-decrypt ' + method + ' HTTP ' + response.status());
    if (response.status() === 400) {
      // Report only known categories. Never print a response body, job identifier or signature.
      try {
        const { error } = await response.json();
        const labels = ['malformed_json', 'request_error', 'not_ready_for_decryption', 'not_allowed_on_host_acl',
          'missing_fields', 'validation_failed'];
        const label = labels.includes(error?.label) ? error.label : 'unclassified';
        const timestamp = JSON.stringify(error?.details ?? []).toLowerCase().includes('timestamp');
        record('Relayer category ' + label + (timestamp ? ' (timestamp)' : ''));
      } catch {
        record('WARN HTTP 400 classification unavailable. Check relayer availability.');
      }
    }
  });
  // Hold a real, successful response before the SDK consumes it. No payload is copied or changed.
  await page.addInitScript((host) => {
    const send = window.fetch.bind(window);
    window.fetch = async (...args) => {
      const result = await send(...args);
      const url = new URL(result.url || location.href);
      if (window.holdDecryption && url.origin === host && /\/user-decrypt\//.test(url.pathname) && result.status === 200) {
        window.holdDecryption = false;
        await new Promise((resolve) => { window.releaseDecryption = resolve; });
        window.releaseDecryption = undefined;
      }
      return result;
    };
  }, origin);
  return () => statuses.filter((status) => status === 200).length;
}

async function checkStorage(page) {
  const result = await page.evaluate(async () => {
    const read = (request) => new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    let stores = 0;
    let cached = 0;
    for (const { name } of await indexedDB.databases()) {
      const db = await read(indexedDB.open(name));
      try {
        for (const table of db.objectStoreNames) {
          const keys = await read(db.transaction(table).objectStore(table).getAllKeys());
          stores++;
          cached += keys.filter((key) => String(key).startsWith('zama:decrypt:')).length;
        }
      } finally {
        db.close();
      }
    }
    return { stores, cached };
  });
  check(result.stores > 0 && result.cached === 0, 'IndexedDB checked without stored decryption result keys');
}

async function publicCheck(page, wallet, successes) {
  stage = 'public ACL denial';
  const main = page.getByRole('main');
  const pick = main.getByRole('combobox');
  const label = 'Rate of promoter ' + promoterA.address.slice(0, 6) + '…' + promoterA.address.slice(-4);
  await pick.selectOption({ label });
  const request = main.getByRole('button', { name: /Try to decrypt/ });
  const clear = main.getByRole('status').filter({ hasText: /Decrypted value:/ });
  await main.getByRole('button', { name: 'Use my address' }).click();
  await main.getByRole('button', { name: 'Ask the ACL contract' }).click();
  await main.getByText(/^Denied:/).waitFor();
  check(!(await clear.isVisible()), 'BSC ACL denied access to promoter A’s rate');
  stage = 'unauthorized decryption';
  await wallet.allowPermit(async () => {
    await request.click();
    const refused = main.getByText(/Refused by the Zama network/);
    await refused.or(clear).first().waitFor();
    check(await refused.isVisible() && /not entitled/i.test(await refused.innerText()) &&
      !(await clear.isVisible()), 'Unauthorized decryption specifically refused as not entitled');
  });
  if (probe) return;
  stage = 'public account change to A';
  await wallet.switchTo(0);
  await main.getByText(/Refused by the Zama network/).waitFor({ state: 'hidden' });
  check(!(await clear.isVisible()), 'Switching to A clears the denial and requires a click');
  const before = successes();
  await wallet.allowPermit(async () => {
    await request.click();
    await clear.or(main.getByRole('alert')).or(main.getByText(/Refused by the Zama network/)).first().waitFor();
    if (!await clear.isVisible()) throw new Error('A could not decrypt the public rate.');
    check(/2\.00 cUSDCMock/.test(await clear.innerText()) && successes() > before, 'A explicitly decrypted the same handle on the public page');
  });
  await wallet.switchTo(1);
  check(!(await clear.isVisible()), 'Switching back to B hides the public access result');
  await page.getByRole('button', { name: 'Disconnect' }).click();
  await request.waitFor({ state: 'hidden' });
  check(!(await clear.isVisible()), 'Disconnect leaves no visible access result');
}

async function promoterCheck(page, wallet, successes) {
  const main = page.getByRole('main');
  const field = (label) => main.getByText(label, { exact: true }).locator('..');
  const rate = field('Your rate per signup');
  const paid = field('Paid to you so far');
  const clear = main.locator('.tabular-nums');
  const reveal = (row) => row.getByRole('button', { name: 'Reveal' });
  const locked = async (account) => {
    await main.getByText(new RegExp('ref=' + account.address)).waitFor();
    await reveal(paid).waitFor();
    await reveal(rate).waitFor();
    return (await clear.count()) === 0;
  };
  stage = 'A initial reveal';
  check(await locked(promoterA) && successes() === 0, 'A starts locked before a click');
  await wallet.allowPermit(async () => {
    await reveal(paid).click();
    await paid.getByText('6.00 cUSDCMock', { exact: true }).waitFor();
    check(successes() > 0, 'A saw the documented payout after a live relayer response');
  });
  await checkStorage(page);
  stage = 'A to B';
  await wallet.switchTo(1);
  check(await locked(promoterB), 'B receives a locked view without A’s payout');
  const before = successes();
  stage = 'B own reveal';
  await wallet.allowPermit(async () => {
    await reveal(rate).click();
    await rate.locator('.tabular-nums').waitFor();
    check(successes() > before && await reveal(paid).isVisible(), 'B decrypted their own rate and the payout stayed locked');
  });
  stage = 'B to A';
  await wallet.switchTo(0);
  check(await locked(promoterA), 'Returning to A does not restore either result');

  stage = 'delayed response';
  await page.evaluate(() => { window.holdDecryption = true; });
  await wallet.allowPermit(async () => {
    await reveal(rate).click();
    await page.waitForFunction(() => !!window.releaseDecryption);
  });
  await wallet.switchTo(1);
  check(await locked(promoterB), 'B switched in before A’s successful response reached the SDK');
  await page.evaluate(() => {
    window.leaked = false;
    window.observer = new MutationObserver(() => {
      if (document.querySelector('main .tabular-nums')) window.leaked = true;
    });
    window.observer.observe(document.body, { subtree: true, childList: true, characterData: true });
    window.releaseDecryption();
  });
  await page.waitForFunction(() => !window.releaseDecryption);
  // Observation window for any stale renders following SDK processing.
  await page.waitForTimeout(2500);
  check(await locked(promoterB) && await page.evaluate(() => {
    window.observer.disconnect();
    return !window.leaked;
  }), 'The late response never rendered under B during observation');
  await checkStorage(page);
  await main.getByRole('link', { name: 'Public view' }).click();
}

let server;
let browser;
async function startLocal() {
  server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '0'], {
    cwd: resolve('app'), stdio: ['ignore', 'pipe', 'ignore'],
  });
  return new Promise((ok, fail) => {
    const timer = setTimeout(() => fail(new Error('Start the production build first.')), 30000);
    server.once('exit', () => { clearTimeout(timer); fail(new Error('Next.js exited.')); });
    server.stdout.on('data', (chunk) => {
      const url = /http:\/\/127\.0\.0\.1:\d+/.exec(chunk.toString())?.[0];
      if (url) { clearTimeout(timer); ok(url); }
    });
  });
}

async function runCampaign(origin, accounts, campaign) {
  stage = 'Chrome connection for campaign ' + campaign;
  record('Opening ' + (production ? origin : 'local build') + ' campaign ' + campaign);
  const page = await browser.newPage({ serviceWorkers: 'block' });
  page.setDefaultTimeout(90000);
  const wallet = await attachWallet(page, origin, accounts, record, campaign);
  const successes = await watchRelayer(page);
  page.on('pageerror', () => record('WARN Uncaught browser exception during ' + stage));
  page.on('requestfailed', (r) => {
    if (new URL(r.url()).protocol === 'https:') record('WARN Network failure during ' + stage);
  });
  const url = origin + (probe ? '/public/' : '/promoter/') + campaign;
  const response = await page.goto(url);
  check(response?.status() === 200 && page.url() === url, 'Expected campaign URL returned HTTP 200');
  await page.getByRole('button', { name: 'Connect wallet' }).click();
  await page.locator('header [title="' + accounts[0].address + '"]').waitFor();
  if (campaign === 5n) {
    stage = 'campaign 5 referral isolation';
    await checkReferrals(page, wallet, accounts, successes, check);
  } else {
    if (!probe) await promoterCheck(page, wallet, successes);
    await publicCheck(page, wallet, successes);
  }
  await checkStorage(page);
  const { signed, blocked } = wallet.stats();
  check(signed >= accounts.length && blocked === 0, 'Only the expected scoped signing requests were made');
  const reads = successes();
  record('Campaign ' + campaign + ' · permits ' + signed + ' · successful relayer reads ' + reads);
  await page.close();
  return { signed, reads };
}

try {
  const accounts = await signers();
  stage = 'production server startup';
  const origin = production ? productionOrigin : await startLocal();
  stage = 'Chrome launch';
  browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
  const results = [await runCampaign(origin, accounts, 4n)];
  if (production && !probe) results.push(await runCampaign(origin, accounts, 5n));
  const permits = results.reduce((sum, r) => sum + r.signed, 0);
  const reads = results.reduce((sum, r) => sum + r.reads, 0);
  record('DONE ' + (probe ? 'Unprivileged probe' : 'Promoter isolation') + ' · permits ' + permits +
    ' · successful relayer reads ' + reads + ' · transactions 0');
} catch (error) {
  const code = /\bHHE\d+\b/.exec(error.message)?.[0];
  if (code === 'HHE50000') {
    record('FAIL HHE50000. Hardhat rejected the password or keystore integrity. Check the local keystore and retry.');
  } else {
    record('FAIL ' + stage + (error.name === 'TimeoutError' ? ' timed out' : ' stopped') +
      (code ? ' (' + code + ')' : '') + '. Check the testnet RPC, relayer, deployment and local signer setup.');
  }
  process.exitCode = 1;
} finally {
  await browser?.close();
  server?.kill();
}
