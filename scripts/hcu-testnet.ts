import { formatEther, getAddress, keccak256, parseEventLogs, toHex } from 'viem';

import { commissionVaultAbi } from '../app/src/lib/abi/CommissionVault.js';
import { checkGasBudget } from './testnet-gas.js';
import { DAY, openSession, print } from './testnet-session.js';

// BLUEPRINT section 4.7: measure a full 20-promoter campaign on BSC testnet. If either transaction
// reverts on the HCU limit, MAX_PROMOTERS must go down (record it in docs/DECISIONS.md).
const PROMOTERS = 20;

const session = await openSession();
try {
  const { organizer, vault, unit } = session;
  const required = checkGasBudget(
    'hcu',
    await session.publicClient.getGasPrice(),
    await session.publicClient.getBalance({ address: organizer.address }),
  );
  print(`Organizer gas budget for 20 promoters: ${formatEther(required)} tBNB`);
  const now = (await session.publicClient.getBlock()).timestamp;
  const created = await session.confirm(
    'hcu',
    'createCampaign',
    await organizer.vault.write.createCampaign([organizer.address, now + 7n * DAY, now + 14n * DAY]),
  );
  const event = parseEventLogs({ abi: commissionVaultAbi, eventName: 'CampaignCreated', logs: created.logs }).at(0);
  if (!event) throw new Error('createCampaign receipt has no CampaignCreated event.');
  const id = event.args.id;

  // Addresses without wallets: this run only measures cost, nobody claims.
  const promoters = Array.from({ length: PROMOTERS }, (_, i) =>
    getAddress(keccak256(toHex(`hcu-promoter-${String(i)}`)).slice(0, 42)),
  );
  const rates = await organizer.sdk.encrypt({
    values: promoters.map(() => ({ type: 'euint64', value: unit })),
    contractAddress: vault,
    userAddress: organizer.address,
  });
  await session.confirm(
    'hcu',
    `addPromoters (${String(PROMOTERS)})`,
    await organizer.vault.write.addPromoters([id, promoters, rates.encryptedValues, rates.inputProof]),
  );

  const counts = await organizer.sdk.encrypt({
    values: promoters.map((_, i) => ({ type: 'euint32', value: BigInt(i) })),
    contractAddress: vault,
    userAddress: organizer.address,
  });
  await session.confirm(
    'hcu',
    `recordBatch (${String(PROMOTERS)})`,
    await organizer.vault.write.recordBatch([id, 1n, counts.encryptedValues, counts.inputProof]),
  );
  print(`Campaign ${String(id)}: a ${String(PROMOTERS)}-promoter batch fits in one transaction.`);
  session.printEvidence();
} finally {
  session.close();
}
