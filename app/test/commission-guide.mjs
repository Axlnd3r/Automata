import assert from 'node:assert/strict';

export async function checkCommissionGuide(page, pass) {
  const guide = page.getByRole('region', { name: 'Two-wallet walkthrough' });
  const choice = (name) => guide.getByRole('button', { name, exact: true });
  const ledger = page.getByRole('region', { name: 'Mock commission example' });
  const as = (name) => ledger.getByRole('button', { name, exact: true }).click();
  const results = () => ledger.locator('dd').allTextContents();
  const hidden = Array(3).fill('Encrypted');
  const full = ['20', '6', '14'];
  const own = ['2', '3', '6'];

  assert.equal(await guide.locator('button .guide-drawing').count(), 6);
  await choice('Claim and compare').press('Enter');
  assert.equal(await choice('Claim and compare').getAttribute('aria-current'), 'step');
  assert.equal(await guide.locator('.action-target').innerText(), 'Claim');
  await choice('Add a promoter').click();
  assert.equal(await guide.locator('.action-target').innerText(), 'Encrypt rates and add');
  assert.equal(await guide.locator('.action-preview dd').last().textContent(), '2');
  pass('six illustrations, keyboard selection and matching button cues');

  assert.deepEqual(await results(), [...own, ...full]);
  await as('Promoter');
  assert.deepEqual(await results(), [...own, ...hidden]);
  await as('Auditor');
  assert.deepEqual(await results(), [...hidden, ...full]);
  await as('Public');
  assert.deepEqual(await results(), [...hidden, ...hidden]);
  assert.equal(await ledger.locator('.masked').count(), 6);
  pass('the mock example displays the correct amounts for each role and hides all numbers from public view');

  await as('Organizer');
  await as('Try a budget shortfall');
  assert.deepEqual(await results(), [...own, '4', '0', '4']);
  await as('Promoter');
  assert.deepEqual(await results(), [...own, ...hidden]);
  assert.match(await ledger.innerText(), /keeps all 3 referrals/);
  await as('Restore funded example');
  await as('Organizer');
  assert.deepEqual(await results(), [...own, ...full]);
  pass('short budget, retained referrals and funded example reset');

  await as('Try a budget shortfall');
  await choice('Create a campaign').click();
  for (const label of [
    'Create campaign',
    'Encrypt rates and add',
    'Encrypt and fund',
    'Register',
    'Encrypt and send batch (3 signups)',
    'Claim',
  ]) {
    await choice('Practice ' + label).click();
  }
  await ledger.getByText(/The promoter receives 6/).waitFor();
  assert.deepEqual(await results(), [...own, ...full]);
  assert.equal(await page.context().pages().length, 1);
  assert.equal(new URL(page.url()).pathname, '/demo/practice');
  pass('all six example buttons complete the practice claim without opening a wallet or another page');

  for (const [width, height] of [
    [320, 640],
    [390, 844],
    [820, 1024],
    [1366, 840],
  ]) {
    await page.setViewportSize({ width, height });
    const size = await page.evaluate(() => document.documentElement.scrollWidth);
    assert.equal(size, width);
    assert.equal(await guide.locator('li button:visible').count(), 6);
  }
  await page.emulateMedia({ media: 'print' });
  assert.equal(await page.locator('.print-step:visible').count(), 6);
  assert.equal(await page.locator('.step-detail:visible').count(), 0);
  assert(await page.locator('.print-result').isVisible());
  await page.emulateMedia({ media: 'screen' });
  await page.setViewportSize({ width: 320, height: 640 });
  pass('responsive walkthrough and all six steps in print mode');
}
