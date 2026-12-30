// Exercise the actual promoter route and hooks. The SDK and RPC services are offline fixtures.
import { runWalletChecks } from './wallet-fixture.mjs';

const cleared = 'Your pending referrals were cleared. Nothing was paid.';
const short = "The campaign budget can't cover this claim yet. Nothing was paid and your referrals are still pending.";
const empty = 'You had no verified referrals waiting to be paid, so nothing was paid.';
const uncertain = 'The claim was mined. Reveal your paid total and pending referrals to check the result.';

await runWalletChecks(async ({ p, claim, change, finish, settle, start, test }) => {
  const cases = [
    ['Q4 one base unit', 1n, 0n, 1n, 0n, 'Paid 0.000001 cUSDCMock.'],
    ['payment above a previous total', 2n, 5000000n, 7000001n, 0n, 'Paid 2.000001 cUSDCMock.'],
    ['Q5 cleared at zero rate', 1n, 0n, 0n, 0n, cleared],
    ['short budget', 3n, 2000000n, 2000000n, 3n, short],
    ['empty claim', 0n, 6000000n, 6000000n, 0n, empty],
    ['concurrent batch', 3n, 0n, 0n, 5n, uncertain],
    ['decreasing paid total', 2n, 10n, 9n, 0n, uncertain],
  ];
  const promoter = p.locator('#promoter');
  for (const [name, pending, unpaid, paid, remaining, expected] of cases) {
    await start();
    await change({ values: { pending, unpaid, paid, remaining } });
    await claim();
    await promoter.getByText(/Claim mined/).waitFor();
    await promoter.locator('p[role="status"], p[role="alert"]').first().waitFor();
    test(name + ' displays the correct result', await promoter.getByText(expected, { exact: true }).isVisible());
    const { reads, writes } = await p.evaluate(() => window.test);
    const before = reads.filter(([, , mined]) => !mined);
    const after = reads.filter(([, , mined]) => mined);
    const needsPending = paid === unpaid && pending > 0n;
    test(name + ' reads one pre-claim snapshot', before.length === 2 && before.every(([, block]) => block === 100n));
    test(
      name + ' reads only the necessary handles at the receipt block',
      writes.length === 1 &&
        after.length === (needsPending ? 2 : 1) &&
        after.every(([, block]) => block === 101n) &&
        after.some(([field]) => field === 'paidTo') &&
        after.some(([field]) => field === 'pendingReferralsOf') === needsPending,
    );
  }

  await start();
  await change({ noHistory: true });
  await claim();
  await promoter.getByText(/Claim mined/).waitFor();
  const error = promoter.getByRole('alert');
  await error.waitFor();
  test(
    'unavailable receipt state explains recovery without another claim',
    (await error.innerText()).includes('Reveal your paid total and pending referrals'),
  );
  test(
    'an unavailable historical state never falls back to latest or sends a second claim',
    await p.evaluate(
      () =>
        window.test.writes.length === 1 &&
        window.test.reads.filter(([, , mined]) => mined).every(([, block]) => block === 101n),
    ),
  );

  await start('remaining');
  await change({ values: { pending: 1n, paid: 0n, remaining: 0n } });
  await claim();
  await promoter.getByText(/Claim mined/).waitFor();
  await settle();
  const blocked = await p.evaluate(() => !!window.release);
  test('zero payment waits for the post-claim count', blocked);
  if (blocked) await finish({ address: await p.evaluate(() => window.b) });
  test(
    'the next account never sees the previous settlement',
    blocked &&
      !(await promoter.getByText(cleared, { exact: true }).isVisible()) &&
      !(await promoter.getByText(short, { exact: true }).isVisible()),
  );
});
