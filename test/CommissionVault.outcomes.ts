import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { claimMessage, claimOutcome } from '../app/src/lib/claim.js';
import { tokenFormatter } from '../app/src/lib/format.js';
import { connect, deployCampaign, NOT_ALLOWED, TOKEN } from './CommissionVault.fixture.js';

void describe('CommissionVault: decrypted state and promoter messages', async function () {
  const env = await connect();
  const { organizer, promoterA, promoterB, outsider, networkHelpers } = env;
  const A = promoterA.account.address;
  const format = tokenFormatter(6);

  async function settle(c: Awaited<ReturnType<typeof deployCampaign>>, wallet: typeof promoterA) {
    const args = [c.id, wallet.account.address] as const;
    const pending = async () => BigInt(await c.decrypt32(await c.vault.read.pendingReferralsOf(args), wallet));
    const paid = async () => c.decrypt64(await c.vault.read.paidTo(args), wallet);
    const pendingBefore = await pending();
    const paidBefore = await paid();
    await c.claim(wallet);
    const pendingAfter = await pending();
    const paidAfter = await paid();
    const snapshot = { pendingBefore, pendingAfter, paidBefore, paidAfter };
    const outcome = claimOutcome(snapshot);
    return { ...snapshot, outcome, message: claimMessage(outcome, format) };
  }

  void it('Q1 keeps counts on a short budget and pays once after a top-up in the same epoch', async function () {
    const c = await deployCampaign(env);
    await c.fund(10n * TOKEN);
    await c.recordBatch(1n, [3n, 2n, 0n]);
    await c.claim(promoterA);
    const short = await settle(c, promoterB);
    assert.equal(short.outcome.kind, 'budget-short');
    assert.equal(short.pendingAfter, 2n);
    assert.equal(short.paidAfter, 0n);

    await c.fund(10n * TOKEN);
    const paid = await settle(c, promoterB);
    assert.equal(paid.paidAfter, 6n * TOKEN);
    assert.equal(paid.pendingAfter, 0n);
    assert.equal(paid.message, 'Paid 6.00 cUSDCMock.');
    assert.equal((await settle(c, promoterB)).outcome.kind, 'nothing-pending');
    assert.equal(await c.balanceOf(promoterB), 6n * TOKEN);
    assert.equal((await c.vault.read.campaign([c.id]))[7], 1n);
    assert.deepEqual(await c.totalsAs(organizer), { funded: 20n * TOKEN, paid: 12n * TOKEN, budget: 8n * TOKEN });
  });

  void it('Q2 accepts both actions at the exact respective deadline seconds', async function () {
    const c = await deployCampaign(env);
    await c.fund(2n * TOKEN);
    await networkHelpers.time.setNextBlockTimestamp(c.referralDeadline);
    await c.recordBatch(1n, [1n, 0n, 0n]);
    assert.equal(BigInt(await networkHelpers.time.latest()), c.referralDeadline);
    await networkHelpers.time.setNextBlockTimestamp(c.claimDeadline);
    await c.claim(promoterA);
    assert.equal(BigInt(await networkHelpers.time.latest()), c.claimDeadline);
    assert.equal(await c.balanceOf(promoterA), 2n * TOKEN);
  });

  void it('Q3 lets a distinct verifier submit counts without reading the rate', async function () {
    const c = await deployCampaign(env);
    await c.vault.write.createCampaign([outsider.account.address, c.referralDeadline, c.claimDeadline]);
    const id = await c.vault.read.campaignCount();
    await c.addPromoters([A], [TOKEN], organizer, id);
    await c.recordBatch(1n, [4n], outsider, id);
    assert.equal(await c.decrypt32(await c.vault.read.pendingReferralsOf([id, A]), promoterA), 4);
    await assert.rejects(c.decrypt64(await c.vault.read.rateOf([id, A]), outsider), NOT_ALLOWED);
  });

  void it('Q4 shows one base unit exactly after the mock token moves it', async function () {
    const c = await deployCampaign(env);
    await c.addPromoters([outsider.account.address], [1n]);
    await c.fund(1n);
    await c.recordBatch(1n, [0n, 0n, 0n, 1n]);
    const result = await settle(c, outsider);
    assert.equal(await c.balanceOf(outsider), 1n);
    assert.equal(result.paidAfter - result.paidBefore, 1n);
    assert.equal(result.pendingAfter, 0n);
    assert.deepEqual(await c.totalsAs(organizer), { budget: 0n, funded: 1n, paid: 1n });
    assert.equal(result.message, 'Paid 0.000001 cUSDCMock.');
  });

  void it('Q5 reports a cleared zero-rate referral without blaming the budget', async function () {
    const c = await deployCampaign(env);
    await c.addPromoters([outsider.account.address], [0n]);
    await c.fund(TOKEN);
    await c.recordBatch(1n, [0n, 0n, 0n, 1n]);
    const result = await settle(c, outsider);
    assert.equal(result.pendingBefore, 1n);
    assert.equal(result.pendingAfter, 0n);
    assert.equal(result.paidAfter - result.paidBefore, 0n);
    assert.equal(await c.balanceOf(outsider), 0n);
    assert.deepEqual(await c.totalsAs(organizer), { budget: TOKEN, funded: TOKEN, paid: 0n });
    assert.equal(result.outcome.kind, 'cleared');
    assert.equal(result.message, 'Your pending referrals were cleared. Nothing was paid.');
  });
});
