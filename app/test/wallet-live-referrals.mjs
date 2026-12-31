// Campaign 5 contains the five synthetic registrations recorded in docs/EVIDENCE.md.
export async function checkReferrals(page, wallet, accounts, successes, check) {
  const main = page.getByRole('main');
  const row = main.getByText('Verified referrals not yet paid', { exact: true }).locator('..');
  const reveal = row.getByRole('button', { name: 'Reveal' });
  for (const [step, index] of [0, 1, 0].entries()) {
    if (step) await wallet.switchTo(index);
    const label = 'Campaign 5 step ' + (step + 1) + ' promoter ' + (index ? 'B' : 'A');
    await main.getByText(new RegExp('ref=' + accounts[index].address)).waitFor();
    await reveal.waitFor();
    check(await main.locator('.tabular-nums').count() === 0, label + ' starts locked');
    const before = successes();
    await wallet.allowPermit(async () => {
      await reveal.click();
      await row.locator('.tabular-nums').waitFor();
      check(await row.locator('.tabular-nums').innerText() === (index ? '2' : '3') && successes() > before,
        label + ' matched the fixture after a new live read');
    });
  }
  await page.getByRole('button', { name: 'Disconnect' }).click();
  await reveal.waitFor({ state: 'hidden' });
  check(await main.locator('.tabular-nums').count() === 0, 'Disconnect clears the campaign 5 referral result');
}
