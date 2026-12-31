// Exercise a local production build in Chrome without signing, RPC access or a Redis connection.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { checkCommissionGuide } from './commission-guide.mjs';

const { chromium } = createRequire(resolve('tmp/verifier-tools/package.json'))('playwright-core');
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '0'], {
  cwd: resolve('app'),
  stdio: ['ignore', 'pipe', 'inherit'],
  env: {
    ...process.env,
    NEXT_TELEMETRY_DISABLED: '1',
    UPSTASH_REDIS_REST_URL: 'https://127.0.0.1:1',
    UPSTASH_REDIS_REST_TOKEN: 'offline',
  },
});

let browser;
const errors = [];
const pass = (name) => process.stdout.write('PASS ' + name + '\n');
try {
  const url = await new Promise((ok, fail) => {
    const timeout = setTimeout(() => fail(new Error('Local production server did not start.')), 30000);
    server.once('exit', () => {
      clearTimeout(timeout);
      fail(new Error('Local Next.js process exited.'));
    });
    server.stdout.on('data', (chunk) => {
      const address = /http:\/\/127\.0\.0\.1:\d+/.exec(chunk.toString())?.[0];
      if (address) {
        clearTimeout(timeout);
        ok(address);
      }
    });
  });
  browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
    args: ['--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ timezoneId: 'Asia/Kathmandu', reducedMotion: 'reduce', hasTouch: true });
  page.setDefaultTimeout(12000);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (r) =>
    r
      .request()
      .url()
      .startsWith(url + '/')
      ? r.continue()
      : r.abort(),
  );
  await page.goto(url);
  const slider = page.getByRole('slider', { name: 'Rotate Automata emblem' });
  await slider.waitFor();
  await page.locator('time').waitFor();
  await page.evaluate(() => document.fonts.ready);
  assert.match(await page.locator('.clock').innerText(), /UTC\+5:45/);
  assert.match(await page.locator('time').getAttribute('aria-label'), /^(0[1-9]|1[012]):[0-5]\d [AP]M$/);
  pass('local clock and fractional UTC offset');

  const routes = ['Organizer', 'Promoter', 'Auditor', 'Public view'];
  const link = (name) => page.getByRole('link', { name, exact: true });
  const reachable = (locator) =>
    locator.evaluate((el) => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
    });
  for (const [width, height] of [
    [320, 640],
    [390, 844],
    [820, 1024],
    [1024, 768],
    [1366, 840],
  ]) {
    await page.setViewportSize({ width, height });
    // Wait for the ResizeObserver to update the WebGL drawing buffer.
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const size = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.scrollHeight,
    ]);
    assert.deepEqual(size, [width, height]);
    assert(await reachable(slider));
    for (const name of routes) assert(await reachable(link(name)), name);
    for (const name of ['Try demo', 'Create campaign', 'How it works', 'Why Automata?'])
      assert(await reachable(link(name)), name);
    assert(await reachable(page.getByRole('button', { name: /Explore privacy/ })));
    pass('single-screen home and reachable controls at ' + width + 'x' + height);
  }
  for (const [key, expected] of [
    ['ArrowRight', '10'],
    ['End', '180'],
    ['Home', '-180'],
    ['Enter', '0'],
  ]) {
    await slider.press(key);
    assert.equal(await slider.getAttribute('aria-valuenow'), expected);
  }
  const box = await slider.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.75, box.y + box.height / 2);
  await page.mouse.up();
  assert(Number(await slider.getAttribute('aria-valuenow')) > 70);
  await slider.dblclick();
  assert.equal(await slider.getAttribute('aria-valuenow'), '0');
  pass('3D rotation by keyboard and drag with reduced motion, limits and reset');

  const privacy = page.getByRole('button', { name: 'Privacy details' });
  const dialog = page.getByRole('dialog');
  await privacy.click();
  await dialog.getByRole('heading', { name: 'Encrypted' }).waitFor();
  await dialog.getByRole('heading', { name: 'Public' }).waitFor();
  assert.equal(await link('Check access in campaign #4').getAttribute('href'), '/public/4');
  await page.keyboard.press('Escape');
  assert.equal(await privacy.evaluate((el) => el === document.activeElement), true);
  await privacy.click();
  await dialog.getByRole('button', { name: 'Close' }).click();
  assert.equal(await dialog.count(), 0);
  pass('privacy disclosures, both dismissal paths and keyboard focus');

  await page.setViewportSize({ width: 390, height: 844 });
  const session = await page.context().newCDPSession(page);
  const phone = await slider.boundingBox();
  const swipe = (type, offset) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: offset ? [{ x: phone.x + phone.width * offset, y: phone.y + phone.height / 2 }] : [],
    });
  await swipe('touchStart', 0.6);
  for (const fraction of [0.5, 0.4, 0.3]) {
    await page.waitForTimeout(40);
    await swipe('touchMove', fraction);
  }
  // Simulate a deliberate drag. Chrome suppresses the first tap after a fast fling.
  await page.waitForTimeout(150);
  await swipe('touchEnd');
  await session.detach();
  assert(Number(await slider.getAttribute('aria-valuenow')) < -75);
  pass('horizontal swipe rotates the emblem on a touch viewport');

  for (const name of routes) {
    await link(name).tap();
    await page.getByRole('heading', { name, exact: true }).waitFor();
    assert.equal(await link(name).getAttribute('aria-current'), 'page');
    if (name !== 'Public view') {
      await link('Browse campaigns without a wallet').waitFor();
      assert.equal(await page.getByRole('listitem').count(), 3);
    }
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await link('Automata').click();
    await slider.waitFor();
    pass(name + ' navigation and return to interactive home');
  }

  const action = (name) => page.getByRole('button', { name, exact: true });
  const heading = (name) => page.getByRole('heading', { name, exact: true }).waitFor();
  const noOverflow = async () => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.setViewportSize({ width: 320, height: 640 });
  await link('Try demo').click();
  await heading('Trace a commission.');
  await action('Verify saved receipts').click();
  await heading('The saved receipts match');
  assert.deepEqual(await page.locator('.tour-stats dd').allTextContents(), ['6', '60', '12']);
  assert.match(await link('View claim on BscScan').getAttribute('href'), /0x0ba4c155.*8e68a51$/);
  await noOverflow();
  pass('saved claim verification and source receipt without a wallet or RPC');
  await action('Test altered copy').click();
  await heading('Altered copy rejected');
  assert.equal(await link('Open campaign #4').getAttribute('href'), '/public/4');
  await page.getByText(/whether any tokens moved/).waitFor();
  await noOverflow();
  await action('Start over').click();
  await heading('Start with the public record');
  assert.equal(await page.getByText('Altered copy rejected').count(), 0);
  pass('altered debit rejection, limits and restart');

  await link('Try it with two wallets').click();
  const guide = [
    'Create a campaign',
    'Add a promoter',
    'Fund the campaign',
    'Register three times',
    'Verify the signups',
    'Claim and compare',
  ];
  for (const [i, label] of guide.entries()) {
    if (i) await action('Next step').click();
    await heading(label);
    const promoter = i === 3 || i === 5;
    const destination = link(promoter ? 'Open Promoter' : 'Open Organizer');
    assert.equal(await destination.getAttribute('href'), promoter ? '/promoter' : '/organizer');
    assert.equal(await destination.getAttribute('target'), '_blank');
    await noOverflow();
  }
  await action('Start over').click();
  await action('Verify the signups').click();
  await action('Back').click();
  await heading('Register three times');
  pass('six self-guided wallet steps, correct roles, back, direct selection and restart');
  await link('Automata').click();
  await link('How it works').click();
  await heading('How private commissions work');
  await checkCommissionGuide(page, pass);

  await link('Why Automata?').click();
  await heading('What would winning fund?');
  await heading('Before real funds');
  assert.equal(await page.locator('.vision-plan li').count(), 3);
  await noOverflow();
  assert.equal(await link('Try the demo without a wallet').getAttribute('href'), '/demo');
  await link('Automata').click();
  await link('Why Automata?').click();
  await heading('What would winning fund?');
  await link('Automata').click();
  await link('Create campaign').click();
  await heading('Organizer');
  assert.equal(await link('Follow the two-wallet guide').getAttribute('href'), '/demo/practice');
  await link('Automata').click();
  await slider.waitFor();
  pass('home, campaign onboarding, project vision, pilot and launch criteria');

  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : getContext.call(this, type, ...args);
    };
  });
  const fallback = page.waitForResponse(url + '/automata.webp');
  await page.reload();
  await page.locator('time').waitFor();
  assert((await fallback).ok());
  assert.equal(await slider.count(), 0);
  const picture = page.getByRole('img', { name: 'Automata emblem' });
  assert.equal(await picture.evaluate((el) => el.tabIndex), -1);
  assert.match(await picture.evaluate((el) => getComputedStyle(el).backgroundImage), /automata\.webp/);
  pass('static emblem and no inaccessible slider when WebGL is unavailable');

  await link('Organizer').click();
  await page.getByRole('button', { name: 'Connect wallet' }).click();
  await page.getByRole('banner').getByRole('alert').filter({ hasText: 'Install or unlock a browser wallet' }).waitFor();
  assert(await reachable(link('Public view')), 'Wallet error must leave mobile navigation usable');
  assert.deepEqual(errors, []);
  pass('missing wallet keeps public navigation accessible and no page errors');
} finally {
  await browser?.close();
  server.kill();
}
