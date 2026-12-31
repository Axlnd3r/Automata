import { describe, expect, it } from 'vitest';
import { encodeFunctionData, keccak256, toHex, zeroAddress } from 'viem';
import { commissionVaultAbi as abi } from '../src/lib/abi/CommissionVault';
import { mutationDigest } from '../src/lib/verifierAuth';
import { checkCall, id, organizer, promoters, vault } from './verifier-live-provider.mjs';

const tx = (functionName, args) => ({
  from: organizer, to: vault, chainId: '0x61', data: encodeFunctionData({ abi, functionName, args }),
});
const handles = [1, 2].map((n) => toHex(n, { size: 32 }));
const ids = ['a', 'b', 'c', 'd', 'e'];
const batch = tx('recordBatch', [id, 1n, handles, '0x1234']);
const digest = mutationDigest(vault, 97, ids, 1, keccak256(batch.data));
const verify = (request, selection = ids) => checkCall(request, 'recordBatch', [], selection, digest);

describe('BSC hosted verifier signing scope', () => {
  it('accepts only the planned test campaign, roster and reserved batch', () => {
    const now = BigInt(Math.floor(Date.now() / 1000));
    const deadlines = [now + 86400n, now + 172800n];
    checkCall(tx('createCampaign', [organizer, ...deadlines]), 'createCampaign', deadlines);
    checkCall(tx('addPromoters', [id, promoters, handles, '0x1234']), 'addPromoters');
    verify(batch);
    expect(() => checkCall(tx('createCampaign', [zeroAddress, ...deadlines]), 'createCampaign', deadlines)).toThrow();
    expect(() => checkCall(tx('addPromoters', [id, [...promoters].reverse(), handles, '0x1234']), 'addPromoters')).toThrow();
  });
  it.each([
    ['mainnet', { chainId: 56 }],
    ['value', { value: 1n }],
    ['other target', { to: zeroAddress }],
    ['other signer', { from: zeroAddress }],
    ['other epoch', tx('recordBatch', [id, 2n, handles, '0x1234'])],
    ['other campaign', tx('recordBatch', [4n, 1n, handles, '0x1234'])],
    ['different proof', tx('recordBatch', [id, 1n, handles, '0x5678'])],
    ['different action', tx('claim', [id])],
  ])('blocks %s', (_, change) => {
    expect(() => verify({ ...batch, ...change })).toThrow();
  });
  it('rejects reordered IDs or a missing reservation', () => {
    expect(() => verify(batch, [...ids].reverse())).toThrow();
    expect(() => checkCall(batch, 'recordBatch', [], ids)).toThrow();
  });
});
