import { confidentialTransferAndCallContract } from '@zama-fhe/sdk';
import { encodeAbiParameters, erc20Abi, formatEther, formatUnits, type Hex, parseAbi, parseEventLogs } from 'viem';

import { commissionVaultAbi } from '../app/src/lib/abi/CommissionVault.js';
import { checkGasBudget, claimGas } from './testnet-gas.js';
import { type Actor, DAY, openSession, print, type Session, TOKEN, untilDecryptable } from './testnet-session.js';

// T3 end-to-end run on BSC testnet: every step prints its tx hash, gasUsed and decrypted values,
// and the run ends with rows for docs/EVIDENCE.md. Expected: A +6 tokens, paidTo A = 6, budget 14, paid 6.

const wrapperAbi = parseAbi(['function underlying() view returns (address)']);
// USDCMock on BSC testnet exposes a public mint (checked with eth_call on 2026-12-16).
const mintAbi = parseAbi(['function mint(address to, uint256 amount)']);

function expectEqual(label: string, actual: bigint, expected: bigint, format: (value: bigint) => string) {
  if (actual !== expected) throw new Error(`${label}: expected ${format(expected)}, got ${format(actual)}.`);
  print(`    ${label} = ${format(actual)}`);
}

async function fundClaimGas(s: Session, id: bigint) {
  const account = s.promoterA.address;
  const [estimate, price, balance] = await Promise.all([
    s.publicClient.estimateContractGas({
      address: s.vault,
      abi: commissionVaultAbi,
      functionName: 'claim',
      args: [id],
      account,
    }),
    s.publicClient.getGasPrice(),
    s.publicClient.getBalance({ address: account }),
  ]);
  const { gas, gasPrice, topUp } = claimGas(estimate, price, balance);
  if (topUp > 0n) {
    const hash = await s.organizer.wallet.sendTransaction({ to: account, value: topUp, gasPrice });
    await s.confirm('6', 'tBNB to promoter A for claim gas', hash);
    s.note(`sent ${formatEther(topUp)} tBNB`);
  }
  return { gas, gasPrice };
}

async function ensureConfidentialBalance(s: Session, organizer: Actor, needed: bigint) {
  const token = organizer.sdk.createWrappedToken(TOKEN);
  const balance = await untilDecryptable('organizer cUSDCMock', () => token.balanceOf(organizer.address));
  print(`    organizer cUSDCMock balance = ${s.fmt(balance)}`);
  if (balance >= needed) {
    s.record('3', 'shield', `skipped: organizer already holds ${s.fmt(balance)}`);
    return;
  }
  const shortfall = needed - balance;
  const underlying = await s.publicClient.readContract({ address: TOKEN, abi: wrapperAbi, functionName: 'underlying' });
  const publicBalance = await s.publicClient.readContract({
    address: underlying,
    abi: erc20Abi,
    functionName: 'balanceOf',
    args: [organizer.address],
  });
  if (publicBalance < shortfall) {
    const amount = shortfall - publicBalance;
    const decimals = await s.publicClient.readContract({
      address: underlying,
      abi: erc20Abi,
      functionName: 'decimals',
    });
    const args = [organizer.address, amount] as const;
    const hash = await organizer.wallet.writeContract({
      address: underlying,
      abi: mintAbi,
      functionName: 'mint',
      args,
    });
    await s.confirm('3', 'USDCMock.mint', hash);
    s.note(`minted ${formatUnits(amount, decimals)} USDCMock (public amount)`);
  }
  const approvals: Hex[] = [];
  const shielded = await token.shield(shortfall, { onApprovalSubmitted: (hash) => approvals.push(hash) });
  for (const hash of approvals) await s.confirm('3', 'USDCMock.approve', hash);
  await s.confirm('3', 'shield', shielded.txHash);
  s.note(`shielded ${s.fmt(shortfall)} (public amount)`);
}

async function run(s: Session) {
  const { organizer, promoterA, promoterB, auditor, unit, fmt, vault } = s;
  const count = (value: bigint) => String(value);
  print(`Vault ${vault}\nOrganizer ${organizer.address}, A ${promoterA.address}, B ${promoterB.address}`);
  const required = checkGasBudget(
    'e2e',
    await s.publicClient.getGasPrice(),
    await s.publicClient.getBalance({ address: organizer.address }),
    await s.publicClient.getBalance({ address: promoterA.address }),
  );
  print(`Organizer gas budget including claim funding: ${formatEther(required)} tBNB`);

  print('1. createCampaign (verifier = organizer)');
  const now = (await s.publicClient.getBlock()).timestamp;
  const created = await s.confirm(
    '1',
    'createCampaign',
    await organizer.vault.write.createCampaign([organizer.address, now + 7n * DAY, now + 14n * DAY]),
  );
  const event = parseEventLogs({ abi: commissionVaultAbi, eventName: 'CampaignCreated', logs: created.logs }).at(0);
  if (!event) throw new Error('createCampaign receipt has no CampaignCreated event.');
  const id = event.args.id;
  s.note(`campaign id ${String(id)}`);

  print('2. addPromoters A and B (rates 2 and 3 tokens in one input encrypted for the vault)');
  const rates = await organizer.sdk.encrypt({
    values: [
      { type: 'euint64', value: 2n * unit },
      { type: 'euint64', value: 3n * unit },
    ],
    contractAddress: vault,
    userAddress: organizer.address,
  });
  const promoters = [promoterA.address, promoterB.address];
  await s.confirm(
    '2',
    'addPromoters',
    await organizer.vault.write.addPromoters([id, promoters, rates.encryptedValues, rates.inputProof]),
  );
  const rateA = await organizer.vault.read.rateOf([id, promoterA.address]);
  const clearRateA = await s.decrypt(promoterA, 'rate A (promoter A)', rateA);
  expectEqual('rate A (promoter A)', clearRateA, 2n * unit, fmt);
  s.note(`rate A = ${fmt(clearRateA)} (promoter A)`);

  print('3. shield USDCMock if the organizer holds less than 20 cUSDCMock');
  await ensureConfidentialBalance(s, organizer, 20n * unit);

  print('4. fund 20 tokens with confidentialTransferAndCall (amount encrypted for the token)');
  const amount = await organizer.sdk.encrypt({
    values: [{ type: 'euint64', value: 20n * unit }],
    contractAddress: TOKEN,
    userAddress: organizer.address,
  });
  const encryptedAmount = amount.encryptedValues.at(0);
  if (!encryptedAmount) throw new Error('Encryption returned no value for the funding amount.');
  const data = encodeAbiParameters([{ type: 'uint256' }], [id]);
  const fundCall = confidentialTransferAndCallContract(TOKEN, vault, encryptedAmount, amount.inputProof, data);
  await s.confirm('4', 'confidentialTransferAndCall', await organizer.wallet.writeContract(fundCall));
  const [budgetHandle] = await organizer.vault.read.totals([id]);
  const budget = await s.decrypt(organizer, 'budget (organizer)', budgetHandle);
  expectEqual('budget (organizer)', budget, 20n * unit, fmt);
  s.note(`budget = ${fmt(budget)} (organizer)`);

  print('5. recordBatch epoch 1 with [3, 1] (one input encrypted for the vault)');
  const counts = await organizer.sdk.encrypt({
    values: [
      { type: 'euint32', value: 3n },
      { type: 'euint32', value: 1n },
    ],
    contractAddress: vault,
    userAddress: organizer.address,
  });
  await s.confirm(
    '5',
    'recordBatch',
    await organizer.vault.write.recordBatch([id, 1n, counts.encryptedValues, counts.inputProof]),
  );
  const pendingHandle = await organizer.vault.read.pendingReferralsOf([id, promoterA.address]);
  const pendingA = await s.decrypt(promoterA, 'pending A (promoter A)', pendingHandle);
  expectEqual('pending A (promoter A)', pendingA, 3n, count);
  s.note(`pending A = ${count(pendingA)} (promoter A)`);

  print('6. promoter A claims');
  const tokenA = promoterA.sdk.createToken(TOKEN);
  const before = await untilDecryptable('A cUSDCMock before', () => tokenA.balanceOf(promoterA.address));
  const fees = await fundClaimGas(s, id);
  await s.confirm('6', 'claim', await promoterA.vault.write.claim([id], fees));
  const paidA = await s.decrypt(
    promoterA,
    'paidTo A (promoter A)',
    await promoterA.vault.read.paidTo([id, promoterA.address]),
  );
  expectEqual('paidTo A (promoter A)', paidA, 6n * unit, fmt);
  const after = await untilDecryptable('A cUSDCMock after', () => tokenA.balanceOf(promoterA.address));
  expectEqual('A cUSDCMock balance increase', after - before, 6n * unit, fmt);
  s.note(`paidTo A = ${fmt(paidA)}, A balance +${fmt(after - before)} (promoter A)`);

  print('7. grantAuditor (aggregate), then totals as organizer and auditor');
  await s.confirm('7', 'grantAuditor', await organizer.vault.write.grantAuditor([id, auditor.address, false]));
  const [budgetNow, funded, paid] = await organizer.vault.read.totals([id]);
  for (const who of [organizer, auditor]) {
    expectEqual(`budget (${who.name})`, await s.decrypt(who, `budget (${who.name})`, budgetNow), 14n * unit, fmt);
    expectEqual(`funded (${who.name})`, await s.decrypt(who, `funded (${who.name})`, funded), 20n * unit, fmt);
    expectEqual(`paid (${who.name})`, await s.decrypt(who, `paid (${who.name})`, paid), 6n * unit, fmt);
  }
  s.note(`budget ${fmt(14n * unit)}, funded ${fmt(20n * unit)}, paid ${fmt(6n * unit)} (organizer and auditor)`);

  print("8. decryption check: promoter B and the aggregate auditor cannot open A's rate");
  await s.expectNotEntitled(promoterB, "A's rate (promoter B)", rateA);
  await s.expectNotEntitled(auditor, "A's rate (aggregate auditor)", rateA);
  s.record('8', 'decryption check', "promoter B and the aggregate auditor are refused A's rate (NotEntitledError)");
}

const session = await openSession();
try {
  await run(session);
  session.printEvidence();
} finally {
  session.close();
}
