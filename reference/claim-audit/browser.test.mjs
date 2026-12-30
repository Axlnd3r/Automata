import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { readFile } from 'node:fs/promises';
const load = createRequire(resolve('tmp/verifier-tools/package.json'));
const { chromium } = load('playwright-core');
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const p = await browser.newPage({ viewport: { width: 1360, height: 940 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  const url = pathToFileURL(resolve('reports/claim-audit/index.html')).href;
  await p.goto(url);
  const status = () => p.locator('#status').innerText();
  const report = (s) => process.stdout.write(s + '\n');
  report(await status());
  assert.match(await status(), /Saved snapshot · Rule match/);
  for (const index of [0, 1, 2]) {
    await p.selectOption('#pick', { index });
    assert.equal(await p.locator('details').count(), 5);
    await p.click('#test');
    const result = await p.locator('#experiment').innerText();
    assert.match(result, /Altered copy rejected.*budget must use sent/);
    report(result);
  }
  const download = p.waitForEvent('download');
  await p.click('#save');
  const file = await download;
  const data = JSON.parse(await readFile(await file.path(), 'utf8'));
  assert.equal(data.rows.length, 18);
  report('JSON export OK');
  await p.screenshot({ path: 'tmp/f13-screen.png' });
  await p.setViewportSize({ width: 372, height: 844 });
  assert.equal(await p.evaluate(() => document.body.scrollWidth <= innerWidth), true);
  report('Mobile width OK');
  if (process.argv.includes('--live')) {
    await p.click('#live');
    await p.waitForFunction(() => !document.querySelector('#live').disabled, null, { timeout: 120000 });
    report(await status());
  }
  await p.route('https://**/*', (r) => r.abort());
  await p.click('#live');
  await p.waitForFunction(() => !document.querySelector('#live').disabled);
  assert.match(await status(), /Live check unavailable/);
  await p.click('#offline');
  assert.match(await status(), /Saved snapshot · Rule match/);
  report('Network interruption and saved-state recovery OK');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
