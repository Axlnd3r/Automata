import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { getAddress, zeroAddress } from 'viem';

import { connect, deployCampaign, extraPromoters, NOT_ALLOWED, TOKEN } from './CommissionVault.fixture.js';

void describe('CommissionVault: claims, auditors and withdrawal', async function () {
  const env = await connect();
  const { fhevm, viem, networkHelpers, organizer, promoterA, promoterB, promoterC, outsider, auditor } = env;
  const { assertions } = viem;
  const { time } = networkHelpers;
  const [A, B, C, AUDITOR] = [promoterA, promoterB, promoterC, auditor].map((w) => getAddress(w.account.address));
  const ORGANIZER = getAddress(organizer.account.address);

  void it('C13 claim pays rate x referrals when the budget covers it', async function () {
    const { vault, id, fund, recordBatch, claim, balanceOf, decrypt32, decrypt64, totalsAs } =
      await deployCampaign(env);
    await fund(50n * TOKEN);
    await recordBatch(1n, [5n, 0n, 0n]);

    await assertions.emitWithArgs(claim(promoterA), vault, 'Claimed', [id, A]);
    assert.equal(await balanceOf(promoterA), 10n * TOKEN);
    assert.equal(await decrypt32(await vault.read.pendingReferralsOf([id, A]), promoterA), 0);
    assert.equal(await decrypt64(await vault.read.paidTo([id, A]), promoterA), 10n * TOKEN);
    assert.deepEqual(await totalsAs(organizer), { budget: 40n * TOKEN, funded: 50n * TOKEN, paid: 10n * TOKEN });
  });

  void it('C14 claim pays nothing and keeps referrals pending when the budget is short', async function () {
    const c = await deployCampaign(env);
    const { vault, id, fund, recordBatch, claim, balanceOf, decrypt32, decrypt64, totalsAs } = c;
    // A second funded campaign lets the vault's pooled token balance cover the claim,
    // so only the per-campaign budget check can stop the payment.
    await vault.write.createCampaign([ORGANIZER, c.referralDeadline, c.claimDeadline]);
    await fund(100n * TOKEN, organizer, id + 1n);
    await fund(5n * TOKEN);
    await recordBatch(1n, [5n, 0n, 0n]);

    await claim(promoterA);
    assert.equal(await balanceOf(promoterA), 0n);
    assert.equal(await decrypt32(await vault.read.pendingReferralsOf([id, A]), promoterA), 5);
    assert.equal(await decrypt64(await vault.read.paidTo([id, A]), promoterA), 0n);
    assert.deepEqual(await totalsAs(organizer), { budget: 5n * TOKEN, funded: 5n * TOKEN, paid: 0n });
  });

  void it('C15 a second claim in a row transfers zero and leaves totals unchanged', async function () {
    const { vault, id, fund, recordBatch, claim, balanceOf, decrypt64, totalsAs } = await deployCampaign(env);
    await fund(50n * TOKEN);
    await recordBatch(1n, [5n, 0n, 0n]);
    await claim(promoterA);

    await claim(promoterA);
    assert.equal(await balanceOf(promoterA), 10n * TOKEN);
    assert.equal(await decrypt64(await vault.read.paidTo([id, A]), promoterA), 10n * TOKEN);
    assert.deepEqual(await totalsAs(organizer), { budget: 40n * TOKEN, funded: 50n * TOKEN, paid: 10n * TOKEN });
  });

  void it('C16 claim reverts for a non-promoter, an unknown campaign and after the claim deadline', async function () {
    const { vault, claimDeadline, claim } = await deployCampaign(env);

    await assertions.revertWithCustomError(claim(outsider), vault, 'NotPromoter');
    await assertions.revertWithCustomError(claim(promoterA, 99n), vault, 'UnknownCampaign');
    await time.increaseTo(claimDeadline + 1n);
    await assertions.revertWithCustomError(claim(promoterA), vault, 'ClaimWindowClosed');
  });

  void it('C17 an aggregate auditor decrypts totals but not per-promoter rates', async function () {
    const { vault, id, fund, totalsAs, decrypt64 } = await deployCampaign(env);
    await fund(50n * TOKEN);

    await assertions.revertWithCustomError(
      vault.write.grantAuditor([id, AUDITOR, false], { account: outsider.account }),
      vault,
      'NotOrganizer',
    );
    await assertions.revertWithCustomError(vault.write.grantAuditor([id, zeroAddress, false]), vault, 'ZeroAddress');
    await assertions.emitWithArgs(vault.write.grantAuditor([id, AUDITOR, false]), vault, 'AuditorGranted', [
      id,
      AUDITOR,
      false,
    ]);

    assert.deepEqual(await totalsAs(auditor), { budget: 50n * TOKEN, funded: 50n * TOKEN, paid: 0n });
    await assert.rejects(decrypt64(await vault.read.rateOf([id, A]), auditor), NOT_ALLOWED);
  });

  void it('C18 a full auditor decrypts rates and the new paidTo handle after a later claim', async function () {
    const { vault, id, fund, recordBatch, claim, decrypt32, decrypt64 } = await deployCampaign(env);
    await fund(50n * TOKEN);
    await recordBatch(1n, [5n, 0n, 0n]);
    await vault.write.grantAuditor([id, AUDITOR, true]);

    assert.equal(await decrypt64(await vault.read.rateOf([id, A]), auditor), 2n * TOKEN);
    await claim(promoterA);
    assert.equal(await decrypt64(await vault.read.paidTo([id, A]), auditor), 10n * TOKEN);
    assert.equal(await decrypt32(await vault.read.pendingReferralsOf([id, A]), auditor), 0);
  });

  void it('C19 withdrawRemaining pays the remainder once, only after the claim deadline', async function () {
    const { vault, id, claimDeadline, fund, recordBatch, claim, balanceOf, totalsAs } = await deployCampaign(env);
    await fund(50n * TOKEN);
    await recordBatch(1n, [5n, 0n, 0n]);
    await claim(promoterA);

    await assertions.revertWithCustomError(vault.write.withdrawRemaining([id]), vault, 'ClaimWindowOpen');
    await time.increaseTo(claimDeadline + 1n);
    await assertions.revertWithCustomError(
      vault.write.withdrawRemaining([id], { account: outsider.account }),
      vault,
      'NotOrganizer',
    );
    await assertions.emitWithArgs(vault.write.withdrawRemaining([id]), vault, 'RemainderWithdrawn', [id]);

    assert.equal(await balanceOf(organizer), 990n * TOKEN);
    assert.deepEqual(await totalsAs(organizer), { budget: 0n, funded: 50n * TOKEN, paid: 10n * TOKEN });
    assert.equal((await vault.read.campaign([id]))[4], true);
    await assertions.revertWithCustomError(vault.write.withdrawRemaining([id]), vault, 'AlreadyWithdrawn');
  });

  void it('C20 funded - paid - withdrawn equals the budget after a mixed scenario', async function () {
    const { token, vault, id, claimDeadline, fund, recordBatch, claim } = await deployCampaign(env);
    const read64 = (euint64: `0x${string}`) => fhevm.cleartextDb.readUint64({ euint64 });
    let withdrawn = 0n;
    const checkInvariant = async (step: string) => {
      const [budget, funded, paid] = await Promise.all((await vault.read.totals([id])).map(read64));
      assert.equal(funded - paid - withdrawn, budget, `funded - paid - withdrawn = budget after ${step}`);
      const vaultBalance = await read64(await token.read.confidentialBalanceOf([vault.address]));
      assert.equal(vaultBalance, budget, `vault token balance = budget after ${step}`);
      const paidTo = await Promise.all([A, B, C].map(async (p) => read64(await vault.read.paidTo([id, p]))));
      assert.equal(
        paidTo.reduce((sum, value) => sum + value, 0n),
        paid,
        `sum of paidTo = paid after ${step}`,
      );
    };

    await fund(30n * TOKEN);
    await fund(25n * TOKEN);
    await checkInvariant('two fundings');
    await recordBatch(1n, [5n, 2n, 1n]);
    await claim(promoterA);
    await claim(promoterB);
    await checkInvariant('two claims');
    await fund(5_000n * TOKEN);
    await recordBatch(2n, [10n, 0n, 0n]);
    await claim(promoterC);
    await claim(promoterA);
    await checkInvariant('zero funding and two more claims');
    await recordBatch(3n, [500n, 0n, 0n]);
    await claim(promoterA);
    await checkInvariant('an unaffordable claim');

    await time.increaseTo(claimDeadline + 1n);
    const [budgetBefore] = await vault.read.totals([id]);
    withdrawn = await read64(budgetBefore);
    await vault.write.withdrawRemaining([id]);
    await checkInvariant('withdrawRemaining');
  });

  void it('C21 records a batch for 20 promoters within the HCU limits (mock computes HCU, does not enforce it)', async function () {
    const { vault, id, addPromoters, recordBatch, decrypt32 } = await deployCampaign(env);
    const extra = extraPromoters(17);
    await addPromoters(
      extra,
      extra.map(() => TOKEN),
    );
    const promoters = await vault.read.promotersOf([id]);
    assert.equal(promoters.length, 20);

    const hash = await recordBatch(
      1n,
      promoters.map((_, i) => BigInt(i)),
    );
    const { globalHCU, maxHCUDepth } = await fhevm.computeTransactionHCU(hash);
    assert.ok(globalHCU <= 20_000_000, `globalHCU ${String(globalHCU)} exceeds 20,000,000`);
    assert.ok(maxHCUDepth <= 5_000_000, `maxHCUDepth ${String(maxHCUDepth)} exceeds 5,000,000`);
    assert.equal(await decrypt32(await vault.read.pendingReferralsOf([id, C]), promoterC), 2);
  });
});
