import { runWalletChecks } from './wallet-fixture.mjs';

await runWalletChecks(async ({ p, change, start, test }) => {
  const view = p.locator('#access');
  const decrypt = () => view.getByRole('button', { name: /Try to decrypt/ }).click();
  const calls = () => p.evaluate(() => window.test.decryptions.length);
  const settled = () => view.locator('p[role=alert], p[role=status]').first().waitFor({ timeout: 9000 });

  await start();
  await change({ decryptFailures: 1 });
  await decrypt();
  await settled();
  test('a transient relayer failure recovers on the same click',
    await view.getByText(/Decrypted value:/).isVisible() && await calls() === 2);

  await start();
  await change({ denied: true });
  await decrypt();
  await settled();
  test('an ACL denial stops after one request',
    await view.getByText(/not entitled/).isVisible() && await calls() === 1);

  await start();
  await change({ decryptFailures: 10 });
  await decrypt();
  await settled();
  test('exhausted retries show an error without claiming ACL refusal',
    await view.getByRole('alert').isVisible() && !(await view.getByText(/Refused by/).isVisible()) && await calls() === 3);

  await start();
  await change({ decryptFailures: 1 });
  await decrypt();
  await p.waitForFunction(() => window.test.decryptFailures === 0);
  await change({ address: await p.evaluate(() => window.b) });
  await p.waitForTimeout(1800);
  test('switching wallets cancels the pending retry',
    await calls() === 1 && !(await view.getByText(/Decrypted value:/).isVisible()));
});
