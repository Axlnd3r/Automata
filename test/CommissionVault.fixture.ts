import { network } from 'hardhat';
import { type Address, encodeAbiParameters, getAddress, type Hex, keccak256, toHex } from 'viem';

/** One cUSDCMock in base units (6 decimals). */
export const TOKEN = 1_000_000n;
export const DAY = 86_400n;

// Matches the SDK's ACL refusal exactly, so an unrelated failure cannot pass as "not allowed".
export const NOT_ALLOWED = { name: 'AclUserDecryptionError', message: /is not authorized to decrypt handle/ };

/** Distinct promoter addresses with no wallet behind them, to fill a campaign up to MAX_PROMOTERS. */
export function extraPromoters(count: number) {
  return Array.from({ length: count }, (_, i) =>
    getAddress(keccak256(toHex(`extra-promoter-${String(i)}`)).slice(0, 42)),
  );
}

export async function connect() {
  const { fhevm, viem, networkHelpers } = await network.create();
  const [organizer, promoterA, promoterB, promoterC, outsider, auditor] = await viem.getWalletClients();
  return { fhevm, viem, networkHelpers, organizer, promoterA, promoterB, promoterC, outsider, auditor };
}

type Env = Awaited<ReturnType<typeof connect>>;
type Wallet = Env['organizer'];

/**
 * BLUEPRINT section 5 fixture: mock token, vault, 1,000 tokens minted to the organizer, one campaign
 * (referral deadline +7 days, claim deadline +14 days, verifier = organizer) and promoters A, B, C
 * with rates of 2, 3 and 5 tokens. Each test deploys its own copy, so no state leaks between tests.
 */
export async function deployCampaign(env: Env) {
  const { fhevm, viem, networkHelpers, organizer, promoterA, promoterB, promoterC } = env;
  const token = await viem.deployContract('MockConfidentialToken');
  const vault = await viem.deployContract('CommissionVault', [token.address]);
  await token.write.mint([organizer.account.address, 1_000n * TOKEN]);

  const now = BigInt(await networkHelpers.time.latest());
  const referralDeadline = now + 7n * DAY;
  const claimDeadline = now + 14n * DAY;
  await vault.write.createCampaign([organizer.account.address, referralDeadline, claimDeadline]);
  const id = await vault.read.campaignCount();

  // Rates and referral vectors are encrypted for the vault, in one input per call, as the app does.
  async function encryptForVault(type: 'euint32' | 'euint64', values: readonly bigint[], user: Wallet) {
    const { encryptedValues, inputProof } = await fhevm.client.encryptValues({
      values: values.map((value) => ({ type, value })),
      contractAddress: vault.address,
      userAddress: user.account.address,
    });
    return { handles: encryptedValues, inputProof };
  }

  async function addPromoters(
    promoters: readonly Address[],
    rates: readonly bigint[],
    from = organizer,
    campaignId = id,
  ) {
    const { handles, inputProof } = await encryptForVault('euint64', rates, from);
    return vault.write.addPromoters([campaignId, promoters, handles, inputProof], { account: from.account });
  }

  async function recordBatch(epoch: bigint, counts: readonly bigint[], from = organizer, campaignId = id) {
    const { handles, inputProof } = await encryptForVault('euint32', counts, from);
    return vault.write.recordBatch([campaignId, epoch, handles, inputProof], { account: from.account });
  }

  // Funding amounts are encrypted for the token, which imports them; the vault only sees the moved handle.
  async function fund(amount: bigint, from = organizer, campaignId = id) {
    const encrypted = await fhevm.helpers.encryptUint64({
      value: amount,
      contractAddress: token.address,
      userAddress: from.account.address,
    });
    const data = encodeAbiParameters([{ type: 'uint256' }], [campaignId]);
    return token.write.confidentialTransferAndCall(
      [vault.address, encrypted.externalEuint64, encrypted.inputProof, data],
      {
        account: from.account,
      },
    );
  }

  function claim(promoter: Wallet, campaignId = id) {
    return vault.write.claim([campaignId], { account: promoter.account });
  }

  function decrypt64(handle: Hex, user: Wallet) {
    return fhevm.helpers.decryptUint64({
      euint64: handle,
      contractAddress: vault.address,
      userAddress: user.account.address,
    });
  }

  function decrypt32(handle: Hex, user: Wallet) {
    return fhevm.helpers.decryptUint32({
      euint32: handle,
      contractAddress: vault.address,
      userAddress: user.account.address,
    });
  }

  async function balanceOf(owner: Wallet) {
    const handle = await token.read.confidentialBalanceOf([owner.account.address]);
    return fhevm.helpers.decryptUint64({
      euint64: handle,
      contractAddress: token.address,
      userAddress: owner.account.address,
    });
  }

  async function totalsAs(user: Wallet) {
    const [budget, funded, paid] = await vault.read.totals([id]);
    return {
      budget: await decrypt64(budget, user),
      funded: await decrypt64(funded, user),
      paid: await decrypt64(paid, user),
    };
  }

  await addPromoters(
    [promoterA.account.address, promoterB.account.address, promoterC.account.address],
    [2n * TOKEN, 3n * TOKEN, 5n * TOKEN],
  );

  return {
    token,
    vault,
    id,
    referralDeadline,
    claimDeadline,
    addPromoters,
    recordBatch,
    fund,
    claim,
    decrypt64,
    decrypt32,
    balanceOf,
    totalsAs,
  };
}
