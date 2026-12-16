import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { encodeAbiParameters, getAddress, zeroAddress, zeroHash } from 'viem';

import { connect, DAY, deployCampaign, extraPromoters, NOT_ALLOWED, TOKEN } from './CommissionVault.fixture.js';

void describe('CommissionVault: campaigns, promoters, funding and batches', async function () {
  const env = await connect();
  const { fhevm, viem, networkHelpers, organizer, promoterA, promoterB, promoterC, outsider } = env;
  const { assertions } = viem;
  const { time } = networkHelpers;
  const [A, B, C, D] = [promoterA, promoterB, promoterC, outsider].map((w) => getAddress(w.account.address));
  const ORGANIZER = getAddress(organizer.account.address);

  void it('C1 createCampaign stores metadata, emits CampaignCreated and starts totals at zero', async function () {
    const token = await viem.deployContract('MockConfidentialToken');
    const vault = await viem.deployContract('CommissionVault', [token.address]);
    const now = BigInt(await time.latest());
    const [referralDeadline, claimDeadline] = [now + 7n * DAY, now + 14n * DAY];

    await assertions.emitWithArgs(
      vault.write.createCampaign([B, referralDeadline, claimDeadline]),
      vault,
      'CampaignCreated',
      [1n, ORGANIZER, B, referralDeadline, claimDeadline],
    );
    assert.equal(await vault.read.campaignCount(), 1n);
    assert.deepEqual(await vault.read.campaign([1n]), [
      ORGANIZER,
      B,
      zeroAddress,
      false,
      false,
      referralDeadline,
      claimDeadline,
      0n,
    ]);
    for (const handle of await vault.read.totals([1n])) {
      const clear = await fhevm.helpers.decryptUint64({
        euint64: handle,
        contractAddress: vault.address,
        userAddress: ORGANIZER,
      });
      assert.equal(clear, 0n);
    }
  });

  void it('C2 rejects invalid deadlines, a zero verifier and a zero token', async function () {
    const { vault } = await deployCampaign(env);
    const now = BigInt(await time.latest());

    await assertions.revertWithCustomError(vault.write.createCampaign([A, now, now + DAY]), vault, 'InvalidDeadlines');
    await assertions.revertWithCustomError(
      vault.write.createCampaign([A, now + DAY, now + DAY]),
      vault,
      'InvalidDeadlines',
    );
    await assertions.revertWithCustomError(
      vault.write.createCampaign([zeroAddress, now + DAY, now + 2n * DAY]),
      vault,
      'ZeroAddress',
    );
    await assert.rejects(viem.deployContract('CommissionVault', [zeroAddress]), /ZeroAddress/);
  });

  void it('C3 a promoter decrypts its own rate and another promoter cannot', async function () {
    const { vault, id, decrypt64 } = await deployCampaign(env);
    const rateA = await vault.read.rateOf([id, A]);

    assert.equal(await decrypt64(rateA, promoterA), 2n * TOKEN);
    await assert.rejects(decrypt64(rateA, promoterB), NOT_ALLOWED);
  });

  void it('C4 caps a 200-token rate at MAX_RATE (100 tokens)', async function () {
    const { vault, id, addPromoters, decrypt64 } = await deployCampaign(env);

    await addPromoters([D], [200n * TOKEN]);
    assert.equal(await decrypt64(await vault.read.rateOf([id, D]), organizer), 100n * TOKEN);
  });

  void it('C5 addPromoters reverts on every plaintext rule', async function () {
    const { vault, id, referralDeadline, addPromoters } = await deployCampaign(env);
    const extra = extraPromoters(18);

    await assertions.revertWithCustomError(addPromoters([D], [TOKEN], outsider), vault, 'NotOrganizer');
    await assertions.revertWithCustomError(addPromoters([D], [TOKEN], organizer, 99n), vault, 'UnknownCampaign');
    await assertions.revertWithCustomError(addPromoters([D, extra[17]], [TOKEN]), vault, 'LengthMismatch');
    await assertions.revertWithCustomErrorWithArgs(addPromoters([A], [TOKEN]), vault, 'DuplicatePromoter', [A]);
    await assertions.revertWithCustomErrorWithArgs(addPromoters([D, D], [TOKEN, TOKEN]), vault, 'DuplicatePromoter', [
      D,
    ]);
    await assertions.revertWithCustomError(addPromoters([zeroAddress], [TOKEN]), vault, 'ZeroAddress');

    await addPromoters(
      extra.slice(0, 17),
      extra.slice(0, 17).map(() => TOKEN),
    );
    assert.equal((await vault.read.promotersOf([id])).length, 20);
    await assertions.revertWithCustomError(addPromoters([D], [TOKEN]), vault, 'TooManyPromoters');

    await time.increaseTo(referralDeadline + 1n);
    await assertions.revertWithCustomError(addPromoters([D], [TOKEN]), vault, 'ReferralWindowClosed');
  });

  void it('C6 funding 50 tokens credits budget and funded with the moved amount', async function () {
    const { vault, id, fund, totalsAs, balanceOf, decrypt64 } = await deployCampaign(env);

    await assertions.emitWithArgs(fund(50n * TOKEN), vault, 'Funded', [id]);
    assert.deepEqual(await totalsAs(organizer), { budget: 50n * TOKEN, funded: 50n * TOKEN, paid: 0n });
    assert.equal(await balanceOf(organizer), 950n * TOKEN);
    const [budget] = await vault.read.totals([id]);
    await assert.rejects(decrypt64(budget, promoterA), NOT_ALLOWED);
  });

  void it('C7 funding from anyone but the organizer, for an unknown or closed campaign reverts the whole transfer', async function () {
    const { token, vault, claimDeadline, fund, balanceOf } = await deployCampaign(env);
    await token.write.mint([D, 100n * TOKEN]);

    await assertions.revertWithCustomErrorWithArgs(fund(10n * TOKEN, outsider), vault, 'FundingNotFromOrganizer', [D]);
    assert.equal(await balanceOf(outsider), 100n * TOKEN);
    await assertions.revertWithCustomErrorWithArgs(fund(10n * TOKEN, organizer, 99n), vault, 'UnknownCampaign', [99n]);

    await time.increaseTo(claimDeadline + 1n);
    await assertions.revertWithCustomError(fund(10n * TOKEN), vault, 'ClaimWindowClosed');
    assert.equal(await balanceOf(organizer), 1_000n * TOKEN);
  });

  void it('C8 an EOA calling the transfer callback directly reverts with UnexpectedToken', async function () {
    const { vault, id } = await deployCampaign(env);
    const data = encodeAbiParameters([{ type: 'uint256' }], [id]);

    await assertions.revertWithCustomErrorWithArgs(
      vault.write.onConfidentialTransferReceived([ORGANIZER, ORGANIZER, zeroHash, data], { account: outsider.account }),
      vault,
      'UnexpectedToken',
      [D],
    );
  });

  void it('C9 funding more than the balance moves an encrypted zero and leaves the budget unchanged', async function () {
    const { fund, totalsAs, balanceOf } = await deployCampaign(env);
    await fund(50n * TOKEN);

    await fund(2_000n * TOKEN);
    assert.deepEqual(await totalsAs(organizer), { budget: 50n * TOKEN, funded: 50n * TOKEN, paid: 0n });
    assert.equal(await balanceOf(organizer), 950n * TOKEN);
  });

  void it('C10 batches [5, 0, 2] then [1, 1, 1] leave pending referrals [6, 1, 3]', async function () {
    const { vault, id, recordBatch, decrypt32 } = await deployCampaign(env);

    await assertions.emitWithArgs(recordBatch(1n, [5n, 0n, 2n]), vault, 'BatchRecorded', [id, 1n]);
    await recordBatch(2n, [1n, 1n, 1n]);

    const pending = [];
    for (const [address, wallet] of [
      [A, promoterA],
      [B, promoterB],
      [C, promoterC],
    ] as const) {
      pending.push(await decrypt32(await vault.read.pendingReferralsOf([id, address]), wallet));
    }
    assert.deepEqual(pending, [6, 1, 3]);
    assert.equal((await vault.read.campaign([id]))[7], 2n);
  });

  void it('C11 recordBatch reverts on every plaintext rule', async function () {
    const { vault, referralDeadline, recordBatch } = await deployCampaign(env);

    await assertions.revertWithCustomError(recordBatch(1n, [1n, 1n, 1n], outsider), vault, 'NotVerifier');
    await assertions.revertWithCustomError(recordBatch(1n, [1n, 1n, 1n], organizer, 99n), vault, 'UnknownCampaign');
    await assertions.revertWithCustomErrorWithArgs(recordBatch(0n, [1n, 1n, 1n]), vault, 'StaleEpoch', [0n]);
    await assertions.revertWithCustomError(recordBatch(1n, [1n, 1n]), vault, 'LengthMismatch');
    await recordBatch(1n, [1n, 1n, 1n]);
    await assertions.revertWithCustomErrorWithArgs(recordBatch(1n, [1n, 1n, 1n]), vault, 'StaleEpoch', [1n]);

    await time.increaseTo(referralDeadline + 1n);
    await assertions.revertWithCustomError(recordBatch(2n, [1n, 1n, 1n]), vault, 'ReferralWindowClosed');
  });

  void it('C12 caps a count of 900 at MAX_REFERRALS_PER_EPOCH (500)', async function () {
    const { vault, id, recordBatch, decrypt32 } = await deployCampaign(env);

    await recordBatch(1n, [900n, 0n, 0n]);
    assert.equal(await decrypt32(await vault.read.pendingReferralsOf([id, A]), promoterA), 500);
  });
});
