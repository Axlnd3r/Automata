import { runWalletChecks } from './wallet-fixture.mjs';

await runWalletChecks(async ({ p, claim, change, finish, settle, start, test }) => {
  const a = await p.evaluate(() => window.a);
  const b = await p.evaluate(() => window.b);
  const access = p.locator('#access');
  const decrypt = () => access.getByRole('button', { name: /Try to decrypt/ }).click();
  const selection = access.getByRole('combobox');
  const clear = access.getByText(/Decrypted value:/);
  const paid = p.getByText('Paid 6.00 cUSDCMock.', { exact: true });
  const row = p.locator('#single');
  const reveal = () => row.getByRole('button', { name: 'Reveal' }).click();
  const visible = row.getByText('14000000', { exact: true });
  for (const [name, delta] of Object.entries({
    wallet: { address: b }, disconnect: { address: null }, network: { chainId: 56 },
    connector: { connector: { uid: 'second' } }, campaign: { id: '5' }, navigation: { hidden: true },
  })) {
    await start();
    await claim();
    await paid.waitFor();
    await decrypt();
    await clear.waitFor();
    await reveal();
    await visible.waitFor();
    if (name === 'wallet') {
      test('claim explicitly binds the initiating account and network',
        await p.evaluate(() => window.test.writes[0].join() === [window.a,97].join()));
    }
    await change(delta);
    await settle();
    test(name + ' clears claim result', !(await paid.isVisible()));
    test(name + ' clears public check', !(await clear.isVisible()));
    if (name === 'wallet') await p.getByText(/ref=0x222222/).waitFor();
    if (name === 'network' || name === 'disconnect') {
      test(name + ' disables reveal', await row.getByRole('button', { name: 'Reveal' }).isDisabled());
    }
    await change({ address:a, chainId:97, connector:{uid:'first'}, id:'4', hidden:false });
    await settle();
    test(name + ' return requires fresh clicks', !(await paid.isVisible()) && !(await clear.isVisible())
      && (name === 'campaign' || !(await visible.isVisible())));
  }

  await start();
  await decrypt();
  await clear.waitFor();
  await selection.selectOption('1');
  test('different selected field', !(await clear.isVisible()));
  await decrypt();
  await access.getByText(/Decrypted value: 2\.00/).waitFor();
  await selection.selectOption('0');
  await decrypt();
  await clear.waitFor();
  await reveal();
  await visible.waitFor();
  await change({ handle: 'fresh' });
  test('same field with refreshed handle', !(await clear.isVisible()));
  await change({ handle: 'budget' });
  test('returning handle requires fresh reveal', !(await visible.isVisible()));
  await start();
  await reveal();
  await visible.waitFor();
  await change({ contract: b });
  await settle();
  test('different contract with same handle', !(await visible.isVisible()));

  await start('acl');
  await access.getByRole('textbox').fill(a);
  await access.getByRole('button', { name: /Ask the ACL/ }).click();
  await p.waitForFunction(() => !!window.release);
  await access.getByRole('textbox').fill(b);
  await finish({});
  test('late ACL result for a different target', !(await access.getByText(/^Allowed:/).isVisible()));

  await start('budget');
  await decrypt();
  await p.waitForFunction(() => !!window.release);
  await selection.selectOption('1');
  await finish({});
  test('late decryption after changing selection', !(await clear.isVisible()));

  await start('permit');
  await decrypt();
  await finish({ address:b });
  test('stale permit cannot start a public decryption', await p.evaluate(() => !window.test.decryptions.length));
  await start('permit');
  await reveal();
  await finish({ address:b });
  await change({ address:a });
  await settle();
  test('late permit cannot reopen Reveal', !(await visible.isVisible()));

  for (const gate of ['permit','pending','receipt','paid']) {
    await start(gate);
    await claim();
    await finish({ address:b });
    const { writes, decryptions } = await p.evaluate(() => window.test);
    if (gate === 'permit' || gate === 'pending') test(gate + ' cannot submit a stale claim', writes.length === 0);
    if (gate === 'receipt') test('obsolete receipt stops before decrypting paidTo', !decryptions.includes('paid'));
    test(gate + ' completion cannot show a stale payout', !(await paid.isVisible()));
  }
  await start('pending');
  await claim();
  await p.waitForFunction(() => !!window.release);
  await change({ address:b });
  await finish({ address:a });
  test('round trip to the original wallet cannot resume a claim', await p.evaluate(() => !window.test.writes.length));
  await start('permit');
  await reveal();
  await finish({});
  await visible.waitFor();
  test('fresh permit reveals the selected value', await visible.isVisible());
  await start('budget');
  await reveal();
  await p.waitForFunction(() => !!window.release);
  await change({ handle: 'fresh' });
  await change({ handle: 'budget' });
  const canReopen = await row.getByRole('button', { name: 'Reveal' }).isVisible();
  test('returning to an in-flight handle requires a new click', canReopen);
  if (canReopen) await reveal();
  await settle();
  test('fresh Reveal starts a new read while the first one is pending',
    await p.evaluate(() => window.test.decryptions.length === 2));
  test('second Reveal finishes independently', await visible.isVisible());
  await p.evaluate(() => window.release());
  await visible.waitFor();
  await change({ address:b });
  await settle();
  test('old plaintext removed from the React Query cache', await p.evaluate(() =>
    [...window.clients].every(client => client.getQueryCache().getAll().every(q => q.state.data?.budget === undefined))));
});
