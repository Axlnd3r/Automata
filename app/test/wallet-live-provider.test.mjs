import { bscTestnet } from '@zama-fhe/sdk/chains';
import { zeroAddress } from 'viem';
import { describe, expect, it, vi } from 'vitest';
import snapshot from '../src/lib/claim-audit/snapshot.json';
import { attachWallet, checkPermit, promoterA, promoterB } from './wallet-live-provider.mjs';

const primaryType = 'UserDecryptRequestVerification';
const { vault, token } = snapshot.context;

function permit() {
  return {
    domain: {
      name: 'Decryption',
      version: '1',
      chainId: 97,
      verifyingContract: bscTestnet.verifyingContractAddressDecryption,
    },
    primaryType,
    types: {
      EIP712Domain: [
        { name: 'name', type: 'string' },
        { name: 'version', type: 'string' },
        { name: 'chainId', type: 'uint256' },
        { name: 'verifyingContract', type: 'address' },
      ],
      [primaryType]: [
        { name: 'publicKey', type: 'bytes' },
        { name: 'contractAddresses', type: 'address[]' },
        { name: 'startTimestamp', type: 'uint256' },
        { name: 'durationDays', type: 'uint256' },
        { name: 'extraData', type: 'bytes' },
      ],
    },
    message: {
      startTimestamp: Math.floor(Date.now() / 1000),
      durationDays: '1',
      publicKey: '0x1234',
      extraData: '0x00',
      contractAddresses: [vault, token],
    },
  };
}

describe('live wallet signing scope', () => {
  const validate = (request, signer = promoterA.address) =>
    checkPermit([signer, JSON.stringify(request)], promoterA.address);

  it('accepts a scoped permit only from the active signer', () => {
    const data = permit();
    expect(validate(data)).toEqual(data);
    expect(() => validate(data, promoterB.address)).toThrow();
  });
  it.each([
    'https://unrelated.test',
    'http://automata-one-blue.vercel.app',
    'https://automata-one-blue.vercel.app/other',
    'https://automata-one-blue.vercel.app.example.org',
  ])('never injects the project signer into %s', async (origin) => {
    const page = { exposeBinding: vi.fn(), addInitScript: vi.fn() };
    await expect(attachWallet(page, origin, [promoterA], vi.fn())).rejects.toThrow(/origin/);
    expect(page.exposeBinding).not.toHaveBeenCalled();
    expect(page.addInitScript).not.toHaveBeenCalled();
  });
  it('allows the deployed campaign and refuses a subsequent cross-origin navigation', async () => {
    const origin = 'https://automata-one-blue.vercel.app';
    let url = origin + '/promoter/5';
    const frame = { url: () => url };
    const page = { mainFrame: () => frame, exposeBinding: vi.fn(), addInitScript: vi.fn() };
    await attachWallet(page, origin, [promoterA], vi.fn(), 5n);
    const request = page.exposeBinding.mock.calls[0][1];
    await expect(request({ frame }, 'eth_requestAccounts')).resolves.toEqual([promoterA.address]);
    url = 'https://unrelated.test/promoter/5';
    await expect(request({ frame }, 'eth_accounts')).rejects.toThrow(/document/);
  });
  it('limits the injected provider to the selected campaign', async () => {
    const origin = 'http://127.0.0.1:8080';
    let path = '/promoter/5';
    const frame = { url: () => origin + path };
    const page = { mainFrame: () => frame, exposeBinding: vi.fn(), addInitScript: vi.fn() };
    await expect(attachWallet(page, origin, [promoterA], vi.fn(), 0n)).rejects.toThrow(/positive/);
    await attachWallet(page, origin, [promoterA], vi.fn(), 5n);
    const request = page.exposeBinding.mock.calls[0][1];
    await expect(request({ frame }, 'eth_requestAccounts')).resolves.toEqual([promoterA.address]);
    path = '/promoter/4';
    await expect(request({ frame }, 'eth_accounts')).rejects.toThrow(/document/);
  });
  it('rejects other pages, transaction methods and requests outside the active click', async () => {
    const origin = 'http://127.0.0.1:8080';
    const frame = { url: () => origin + '/promoter/4' };
    const page = { mainFrame: () => frame, exposeBinding: vi.fn(), addInitScript: vi.fn() };
    const signer = { address: promoterA.address, signTypedData: vi.fn() };
    const wallet = await attachWallet(page, origin, [signer], vi.fn());
    const request = page.exposeBinding.mock.calls[0][1];
    await expect(request({ frame: { url: frame.url } }, 'eth_accounts')).rejects.toThrow(/document/);
    await request({ frame }, 'eth_requestAccounts');
    const params = [signer.address, JSON.stringify(permit())];
    await expect(request({ frame }, 'eth_signTypedData_v4', params)).rejects.toThrow(/refused/);
    await wallet.allowPermit(async () => {
      await expect(request({ frame }, 'eth_sendTransaction', [])).rejects.toThrow(/refused/);
      await expect(request({ frame }, 'personal_sign', [])).rejects.toThrow(/refused/);
    });
    await expect(request({ frame }, 'eth_signTypedData_v4', params)).rejects.toThrow(/refused/);
    expect(signer.signTypedData).not.toHaveBeenCalled();
    expect(wallet.stats()).toEqual({ blocked: 4, signed: 0 });
  });
  it.each([
    ['other network', (p) => { p.domain.chainId = 56; }],
    ['other verifier', (p) => { p.domain.verifyingContract = zeroAddress; }],
    ['other domain', (p) => { p.domain.name = 'Token'; }],
    ['delegation', (p) => { p.primaryType = 'DelegatedUserDecryptRequestVerification'; }],
    ['extra field', (p) => { p.types[primaryType].push({ name: 'other', type: 'bytes' }); }],
    ['missing target', (p) => { p.message.contractAddresses = []; }],
    ['additional target', (p) => { p.message.contractAddresses.push(zeroAddress); }],
    ['wrong target', (p) => { p.message.contractAddresses[1] = vault; }],
    ['long duration', (p) => { p.message.durationDays = '2'; }],
    ['stale start', (p) => { p.message.startTimestamp -= 3600; }],
    ['invalid start', (p) => { p.message.startTimestamp = 'never'; }],
    ['empty transport public key', (p) => { p.message.publicKey = '0x'; }],
  ])('rejects %s before signing', (_, edit) => {
    const data = permit();
    edit(data);
    expect(() => validate(data)).toThrow();
  });
});
