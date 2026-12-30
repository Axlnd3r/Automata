// Read-only regression against the campaign 4 claim in docs/EVIDENCE.md. No permit or signing key.
import assert from 'node:assert/strict';
import { bscTestnet } from '@zama-fhe/sdk/chains';
import { createPublicClient, getAddress, http, parseEventLogs } from 'viem';
import { commissionVaultAbi as abi } from '../src/lib/abi/CommissionVault.ts';

const hash = '0x0ba4c155cfcc960968fd681187a586205806f51a2f9e84d4954aaa95b8e68a51';
const promoter = getAddress('0x5Ca8E3A00d0BDBE5a0D5c55272CDF3E05Eba5b1d');
assert.ok(process.env.NEXT_PUBLIC_VAULT_ADDRESS, 'Load the public vault address from app/.env.local.');
const vault = getAddress(process.env.NEXT_PUBLIC_VAULT_ADDRESS);
const client = createPublicClient({ transport: http(process.env.NEXT_PUBLIC_BSC_RPC_URL || bscTestnet.network) });
assert.equal(await client.getChainId(), 97);
const receipt = await client.getTransactionReceipt({ hash });
assert.equal(receipt.status, 'success');
assert.equal(receipt.blockNumber, 148971961n);
assert.equal(getAddress(receipt.to), vault);
assert.equal(getAddress(receipt.from), promoter);
const logs = receipt.logs.filter((log) => getAddress(log.address) === vault);
const claims = parseEventLogs({ abi, logs, eventName: 'Claimed', strict: true });
assert.equal(claims.length, 1);
assert.deepEqual(claims[0].args, { id: 4n, promoter });

// Public handles from the independent Claim Inspector replay at block 151441347.
const expected = {
  paidTo: '0xa0eee2c9f7a9541e9d3b62431249c76157c60f6e28ff00000000000000610500',
  pendingReferralsOf: '0xf01c7ea989bf7233b9f7c017508771e547d07e62a0ff00000000000000610400',
};
const blockNumber = process.argv.includes('--recent') ? await client.getBlockNumber() : receipt.blockNumber;
for (const [functionName, handle] of Object.entries(expected)) {
  const observed = await client
    .readContract({ address: vault, abi, functionName, args: [4n, promoter], blockNumber })
    .catch((error) => {
      throw new Error(
        `Cannot read ${functionName} at block ${blockNumber}. Check RPC history support. ${error.details ?? error.shortMessage}`,
      );
    });
  assert.equal(observed, handle, functionName + ' differs from the recorded claim state');
}
process.stdout.write(
  JSON.stringify({
    hash,
    chain: 97,
    campaign: 4,
    receiptBlock: Number(receipt.blockNumber),
    readBlock: Number(blockNumber),
    matchedHandles: Object.keys(expected),
    decrypted: false,
  }) + '\n',
);
