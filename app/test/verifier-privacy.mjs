import { runWalletChecks } from './wallet-fixture.mjs';

await runWalletChecks(async ({ p, change, finish, settle, start, test }) => {
  const load = p.getByRole('button', { name: 'Load registrations', exact: true });
  const row = p.getByText('Private fixture', { exact: true });
  const send = p.getByRole('button', { name: 'Encrypt and send batch (1 signups)' });
  await p.evaluate(() => {
    window.fetch = async (path, init) => {
      const endpoint = path.split('?')[0].split('/').at(-1);
      const state = window.test;
      state.requests.push(endpoint);
      state.signal = init.signal;
      await window.block(endpoint);
      if (endpoint === 'nonce') return Response.json({ nonce: state.nonce });
      if (state.denied) return Response.json({ error: 'Sign again.' }, { status: state.denied });
      if (endpoint === 'reserve') return Response.json({ reservation: { ids: ['ready'], epoch: 1 } });
      const fixture = { promoter: window.a, createdAt: 1 };
      return Response.json({
        registrations: [
          { ...fixture, id: 'pending', status: 'pending', displayName: 'Private fixture' },
          { ...fixture, id: 'ready', status: 'verified', displayName: 'Ready' },
        ],
      });
    };
  });

  async function open(gate, nonce = '1'.repeat(32)) {
    await start(gate);
    await change({ verifier: true, signatures: [], requests: [], nonce });
    await load.click();
  }
  const a = await p.evaluate(() => window.a);
  const b = await p.evaluate(() => window.b);
  for (const [name, delta] of Object.entries({
    account: { address: b }, disconnect: { address: null }, network: { chainId: 56 },
    connector: { connector: { uid: 'second' } }, campaign: { id: '5' }, navigation: { hidden: true },
  })) {
    await open();
    await row.waitFor();
    await p.getByRole('checkbox').check();
    await change(delta);
    await settle();
    test(name + ' hides the private signup', !(await row.isVisible()));
    await change({ address: a, chainId: 97, connector: { uid: 'first' }, id: '4', hidden: false });
    await settle();
    test(name + ' return requires a new signature', await load.isVisible() && !(await send.isVisible()));
  }

  await open(null, 'invalid');
  await settle();
  test('invalid nonce never reaches the wallet', await p.evaluate(() => window.test.signatures.length === 0));

  for (const denied of [401, 403]) {
    await open();
    await row.waitFor();
    await p.getByRole('checkbox').check();
    await change({ denied });
    const button = denied === 401 ? 'Reload registrations' : 'Verify selected (1)';
    await p.getByRole('button', { name: button }).click();
    await p.getByText('Sign again.').waitFor();
    test('HTTP ' + denied + ' hides previously loaded names and counts',
      await load.isVisible() && !(await row.isVisible()) && !(await send.isVisible()));
  }

  await open('verify');
  await row.waitFor();
  await p.getByRole('checkbox').check();
  await p.getByRole('button', { name: 'Verify selected (1)' }).click();
  await finish({ hidden: true });
  await change({ hidden: false });
  await settle();
  test('hidden verification cannot repopulate the list', await load.isVisible() && !(await row.isVisible()));
  test('verification aborts the pending POST', await p.evaluate(() => window.test.signal?.aborted));

  for (const gate of ['nonce', 'sign', 'registrations']) {
    await open(gate);
    await finish({ connector: { uid: 'second' } });
    test(gate + ' stops on connector change', await p.evaluate((gate) => {
      const { requests, signatures, signal } = window.test;
      if (gate === 'nonce') return signatures.length === 0 && signal?.aborted;
      if (gate === 'sign') return requests.join() === 'nonce';
      return signal?.aborted;
    }, gate));
    test(gate + ' cannot restore old data', !(await row.isVisible()) && await load.isVisible());
  }

  for (const gate of ['encrypt', 'reserve', 'receipt']) {
    await open(gate);
    await row.waitFor();
    await send.click();
    await finish({ address: b });
    const result = await p.evaluate(() => ({
      writes: window.test.writes.length,
      signed: window.test.signatures.length,
      cached: [...window.clients].flatMap((client) => client.getMutationCache().getAll())
        .some((mutation) => mutation.state.variables?.values?.[0]?.type === 'euint32'),
    }));
    test(gate + ' stops further signatures', result.signed === (gate === 'encrypt' ? 1 : 2));
    test(gate + ' stops new submissions', result.writes === (gate === 'receipt' ? 1 : 0));
    test(gate + ' drops plaintext counts from the mutation cache', !result.cached);
  }
});
