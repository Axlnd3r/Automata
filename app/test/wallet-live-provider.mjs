import { bscTestnet } from '@zama-fhe/sdk/chains';
import { getAddress, isHex, verifyTypedData } from 'viem';
import snapshot from '../src/lib/claim-audit/snapshot.json' with { type: 'json' };

export const [promoterA, promoterB] = snapshot.states.find((state) => state.id === '4').members;
export const productionOrigin = 'https://automata-one-blue.vercel.app';
const { vault, token } = snapshot.context;
const permitType = 'UserDecryptRequestVerification';
const fields = 'publicKey:bytes contractAddresses:address[] startTimestamp:uint256 durationDays:uint256 extraData:bytes';
const domainFields = 'name:string version:string chainId:uint256 verifyingContract:address';
const schema = (entries) => entries.map(({ name, type }) => name + ':' + type).join(' ');

// The installed SDK requests a one-day, non-delegated EIP-712 permit. Reject any other signing request.
export function checkPermit([from, json], expected) {
  const { domain, types, message, primaryType } = JSON.parse(json);
  const targets = message.contractAddresses.map((address) => getAddress(address));
  if (getAddress(from) !== expected || primaryType !== permitType ||
    domain.name !== 'Decryption' || domain.version !== '1' || Number(domain.chainId) !== bscTestnet.id ||
    getAddress(domain.verifyingContract) !== getAddress(bscTestnet.verifyingContractAddressDecryption) ||
    schema(types.EIP712Domain) !== domainFields || schema(types[primaryType]) !== fields ||
    targets.length !== 2 || !targets.includes(vault) || !targets.includes(token) ||
    BigInt(message.durationDays) !== 1n || !Number.isSafeInteger(Number(message.startTimestamp)) ||
    Math.abs(Number(message.startTimestamp) - Date.now() / 1000) > 900 ||
    !isHex(message.publicKey) || message.publicKey === '0x' || !isHex(message.extraData)) {
    throw new Error('Unexpected Zama permit. Check the installed SDK and deployment.');
  }
  return { domain, types, message, primaryType };
}

export async function attachWallet(page, origin, accounts, record, campaign = 4n) {
  if (origin !== productionOrigin && !/^http:\/\/127\.0\.0\.1:\d+$/.test(origin)) {
    throw new Error('Unexpected wallet origin. Use the local server or the documented Automata deployment.');
  }
  if (typeof campaign !== 'bigint' || campaign <= 0n) throw new Error('Choose a positive campaign ID.');
  let connected = false;
  let current = accounts[0];
  let authorized;
  let signed = 0;
  let blocked = 0;
  await page.exposeBinding('automataWallet', async ({ frame }, method, params) => {
    if (frame !== page.mainFrame() || !['/promoter/', '/public/'].some((path) => frame.url() === origin + path + campaign)) {
      throw new Error('Unexpected document. Return to the selected campaign.');
    }
    if (method === 'eth_requestAccounts') connected = true;
    if (method === 'eth_accounts' || method === 'eth_requestAccounts') return connected ? [current.address] : [];
    if (method === 'eth_chainId') return '0x61';
    if (method === 'wallet_requestPermissions') return [{ parentCapability: 'eth_accounts' }];
    if (method === 'wallet_revokePermissions') {
      connected = false;
      return null;
    }
    if (method !== 'eth_signTypedData_v4' || !connected || current !== authorized || signed >= 8) {
      blocked++;
      throw new Error('Test wallet refused this request. Only scoped decryption permits are supported.');
    }
    const signer = current;
    authorized = undefined;
    try {
      const request = checkPermit(params, signer.address);
      const signature = await signer.signTypedData(request);
      if (current !== signer || !connected ||
          !(await verifyTypedData({ ...request, signature, address: signer.address }))) {
        throw new Error('The account changed or signature validation failed.');
      }
      signed++;
      record('PASS Verified a one-day vault and token permit on chain 97');
      return signature;
    } catch {
      blocked++;
      record('FAIL Permit validation or signing failed. Check the SDK and signing account.');
      throw new Error('Permit refused. Check the local test runner.');
    }
  });

  await page.addInitScript(() => {
    const listeners = new Map();
    window.ethereum = {
      request: ({ method, params }) => window.automataWallet(method, params),
      on(event, fn) {
        if (!listeners.has(event)) listeners.set(event, new Set());
        listeners.get(event).add(fn);
        return this;
      },
      removeListener(event, fn) {
        listeners.get(event)?.delete(fn);
        return this;
      },
    };
    window.switchAccount = (address) => {
      for (const fn of listeners.get('accountsChanged') ?? []) fn([address]);
    };
  });
  return {
    async switchTo(index) {
      authorized = undefined;
      current = accounts[index];
      await page.evaluate((address) => window.switchAccount(address), current.address);
      await page.locator('header [title="' + current.address + '"]').waitFor();
    },
    async allowPermit(action) {
      authorized = current;
      try {
        await action();
      } finally {
        authorized = undefined;
      }
    },
    stats: () => ({ signed, blocked }),
  };
}
