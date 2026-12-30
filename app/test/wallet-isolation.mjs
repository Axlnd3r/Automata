// Run from the repository root with the isolated Chrome dependencies in docs/submission/VERIFIER.md.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const load = createRequire(resolve('tmp/verifier-tools/package.json'));
const { build } = load('esbuild');
const { chromium } = load('playwright-core');
const src = resolve(process.argv[2] ?? 'app/src');

const entry = `
  import { Activity } from "react";
  import { createRoot } from "react-dom/client";
  import { flushSync } from "react-dom";
  import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
  import { ZamaProvider } from "@zama-fhe/react-sdk";
  import { PromoterCampaign } from "./app/promoter/[id]/PromoterCampaign";
  import { PublicCampaign } from "./app/public/[id]/PublicCampaign";
  import { EncryptedValue } from "./components/EncryptedValue";
  const root = createRoot(document.body);
  const config = {};
  const mount = QueryClient.prototype.mount;
  QueryClient.prototype.mount = function() {
    window.clients.add(this);
    return mount.call(this);
  };
  window.a = "0x"+"1".repeat(40);
  window.b = "0x"+"2".repeat(40);
  window.block = async phase => {
    if (phase !== window.gate) return;
    window.gate = null;
    await new Promise(resolve => { window.release = resolve; });
  };
  window.update = changes => {
    Object.assign(window.test, changes);
    const { hidden, handle, contract } = window.test;
    window.wallet = window.test.address ? {address:window.test.address,chainId:window.test.chainId} : undefined;
    flushSync(() => root.render(
      <QueryClientProvider client={window.client} key={window.run}>
        <ZamaProvider config={config}><Activity mode={hidden ? "hidden" : "visible"}>
          <section id="promoter"><PromoterCampaign /></section>
          <section id="access"><PublicCampaign /></section>
          <section id="single">
            <EncryptedValue label="Test row" handle={handle} contractAddress={contract} format={String} />
          </section>
        </Activity></ZamaProvider>
      </QueryClientProvider>
    ));
  };
  window.start = (gate, permit) => {
    window.run = (window.run ?? 0) + 1;
    window.release = undefined;
    window.gate = gate;
    window.clients = new Set();
    window.client = new QueryClient();
    window.test = { address: window.a, chainId: 97, connector: {uid:"first"}, id:"4", handle:"budget",
      contract:window.a, permit, writes:[], decryptions:[], claimed:false };
    window.update({});
  };
`;

const mocks = {
  'next/navigation': 'export const useParams=()=>({id:window.test.id})',
  'next/link': 'export default ({children})=>children',
  '@/components/ActivityList': 'export const ActivityList=()=>null, useActivity=()=>({})',
  '@/components/CampaignSummary': 'export const CampaignSummary=()=>null',
  '@/lib/contracts': `
    export const commissionVaultAbi=[], confidentialTokenAbi=[], TOKEN="0x"+"3".repeat(40), VAULT="0x"+"4".repeat(40),
      SUPPORTED_CHAIN_ID=97, txUrl=()=>"/tx";
  `,
  '@/lib/campaign': `
    export const useCampaign=()=>({campaign:{referralDeadline:1n,claimDeadline:2n,lastEpoch:1n},
      totals:{budget:window.test.handle}, promoters:[window.a,window.b]});
    export const useNowSeconds=()=>0n, useTokenDecimals=()=>6;
    export const usePromoterHandles=()=>({handles:new Map([[window.a,{rate:"rate",pending:"pending",paid:"paid"}]])});
  `,
  '@zama-fhe/sdk/chains': 'export const bscTestnet={aclContractAddress:"0x1234"}',
  '@zama-fhe/sdk': `
    export class UnshieldAlreadyFinalizedError extends Error {}
    export class ZamaSDK {
      signer={walletAccount:{getSnapshot:()=>window.wallet}};
      onWalletAccountChange(listener) {
        window.listeners ??= new Set();
        window.listeners.add(listener);
        return ()=>window.listeners.delete(listener);
      }
      dispose(){window.disposed=true}
      permits={
        warmTransportKeyPair:async()=>true,
        hasPermit:async()=>window.test.permit,
        grantPermit:async()=>{await window.block("permit");window.test.permit=true}
      };
      decryption={decryptValues:async ([{encryptedValue:h}])=>{
        window.test.decryptions.push(h);
        await window.block(h);
        return {[h]:({pending:3n,paid:6000000n,budget:14000000n,rate:2000000n})[h]??0n};
      }};
    }
  `,
  wagmi: `
    export const useConnection=()=>({...window.test,status:window.test.address?"connected":"disconnected"});
    export const useReadContract=()=>({});
    export const usePublicClient=()=>({
      waitForTransactionReceipt:async({hash})=>{
        await window.block("receipt");
        return {status:"success",transactionHash:hash};
      },
      readContract:async({functionName})=>{
        if(functionName==="isAllowed"){ await window.block("acl"); return true; }
        if(functionName==="pendingReferralsOf") return "pending";
        return window.test.claimed?"paid":"unpaid";
      }
    });
    export const useWriteContract=()=>({mutateAsync:async({account,chainId})=>{
      window.test.writes.push([account,chainId]);
      window.test.claimed=true;
      return "0x"+"1".repeat(64);
    }});
  `,
};

const { outputFiles } = await build({
  stdin: { contents: entry, resolveDir: src, loader: 'tsx' },
  nodePaths: [resolve('app/node_modules')],
  jsx: 'automatic', alias: { '@': src }, write: false, bundle: true,
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [{
    name: 'offline-wallet',
    setup(b) {
      b.onResolve({ filter: /.*/ }, ({ path }) => Object.hasOwn(mocks, path) ? { path, namespace: 'mock' } : undefined);
      b.onResolve({ filter: /^\.\/activity$/ }, () => ({ path: 'activity', namespace: 'mock' }));
      b.onLoad({ filter: /.*/, namespace: 'mock' }, ({ path }) => ({
        contents: path === 'activity' ? 'export const logActivity=async()=>true' : mocks[path], resolveDir: src,
      }));
    },
  }],
});

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(4000);
  await p.route('**/*', r => r.abort());
  const failures = [];
  let count = 0;
  p.on('pageerror', e => failures.push(e.message));
  await p.addScriptTag({ content: outputFiles[0].text });
  const test = (name, ok) => {
    count++;
    if (!ok) failures.push(name);
    process.stdout.write(`${ok ? 'PASS' : 'FAIL'} ${name}\n`);
  };
  const start = async (gate = null) => {
    await p.evaluate(g => window.start(g, g !== 'permit'), gate);
    await settle();
  };
  const change = delta => p.evaluate(d => window.update(d), delta);
  const settle = () => p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const finish = async delta => {
    await p.waitForFunction(() => !!window.release);
    await change(delta);
    await p.evaluate(() => window.release());
    await settle();
  };
  const a = await p.evaluate(() => window.a);
  const b = await p.evaluate(() => window.b);
  const access = p.locator('#access');
  const decrypt = () => access.getByRole('button', { name: /Try to decrypt/ }).click();
  const selection = access.getByRole('combobox');
  const clear = access.getByText(/Decrypted value:/);
  const claim = () => p.getByRole('button', { name: 'Claim', exact: true }).click();
  const paid = p.getByText('Paid 6.00 cUSDCMock.', { exact: true });
  const row = p.locator('#single');
  const reveal = () => row.getByRole('button', { name: 'Reveal' }).click();
  const visible = row.getByText('14000000', { exact: true });
  for (const [name, delta] of Object.entries({
    wallet: { address: b }, disconnect: { address: null }, network: { chainId: 56 },
    connector: { connector: { uid: 'second' } }, campaign: { id: '5' }, navigation: { hidden: true },
  })) {
    await start();
    await claim();
    await paid.waitFor();
    await decrypt();
    await clear.waitFor();
    await reveal();
    await visible.waitFor();
    if (name === 'wallet') {
      test('claim explicitly binds the initiating account and network',
        await p.evaluate(() => window.test.writes[0].join() === [window.a,97].join()));
    }
    await change(delta);
    await settle();
    test(name + ' clears claim result', !(await paid.isVisible()));
    test(name + ' clears public check', !(await clear.isVisible()));
    if (name === 'wallet') await p.getByText(/ref=0x222222/).waitFor();
    if (name === 'network' || name === 'disconnect') {
      test(name + ' disables reveal', await row.getByRole('button', { name: 'Reveal' }).isDisabled());
    }
    await change({ address:a, chainId:97, connector:{uid:'first'}, id:'4', hidden:false });
    await settle();
    test(name + ' return requires fresh clicks', !(await paid.isVisible()) && !(await clear.isVisible())
      && (name === 'campaign' || !(await visible.isVisible())));
  }

  await start();
  await decrypt();
  await clear.waitFor();
  await selection.selectOption('1');
  test('different selected field', !(await clear.isVisible()));
  await decrypt();
  await access.getByText(/Decrypted value: 2\.00/).waitFor();
  await selection.selectOption('0');
  await decrypt();
  await clear.waitFor();
  await reveal();
  await visible.waitFor();
  await change({ handle: 'fresh' });
  test('same field with refreshed handle', !(await clear.isVisible()));
  await change({ handle: 'budget' });
  test('returning handle requires fresh reveal', !(await visible.isVisible()));
  await start();
  await reveal();
  await visible.waitFor();
  await change({ contract: b });
  await settle();
  test('different contract with same handle', !(await visible.isVisible()));

  await start('acl');
  await access.getByRole('textbox').fill(a);
  await access.getByRole('button', { name: /Ask the ACL/ }).click();
  await p.waitForFunction(() => !!window.release);
  await access.getByRole('textbox').fill(b);
  await finish({});
  test('late ACL result for a different target', !(await access.getByText(/^Allowed:/).isVisible()));

  await start('budget');
  await decrypt();
  await p.waitForFunction(() => !!window.release);
  await selection.selectOption('1');
  await finish({});
  test('late decryption after changing selection', !(await clear.isVisible()));

  await start('permit');
  await decrypt();
  await finish({ address:b });
  test('stale permit cannot start a public decryption', await p.evaluate(() => !window.test.decryptions.length));
  await start('permit');
  await reveal();
  await finish({ address:b });
  await change({ address:a });
  await settle();
  test('late permit cannot reopen Reveal', !(await visible.isVisible()));

  for (const gate of ['permit','pending','receipt','paid']) {
    await start(gate);
    await claim();
    await finish({ address:b });
    const { writes, decryptions } = await p.evaluate(() => window.test);
    if (gate === 'permit' || gate === 'pending') test(gate + ' cannot submit a stale claim', writes.length === 0);
    if (gate === 'receipt') test('obsolete receipt stops before decrypting paidTo', !decryptions.includes('paid'));
    test(gate + ' completion cannot show a stale payout', !(await paid.isVisible()));
  }
  await start('pending');
  await claim();
  await p.waitForFunction(() => !!window.release);
  await change({ address:b });
  await finish({ address:a });
  test('round trip to the original wallet cannot resume a claim', await p.evaluate(() => !window.test.writes.length));
  await start('permit');
  await reveal();
  await finish({});
  await visible.waitFor();
  test('fresh permit reveals the selected value', await visible.isVisible());
  await start('budget');
  await reveal();
  await p.waitForFunction(() => !!window.release);
  await change({ handle: 'fresh' });
  await change({ handle: 'budget' });
  const canReopen = await row.getByRole('button', { name: 'Reveal' }).isVisible();
  test('returning to an in-flight handle requires a new click', canReopen);
  if (canReopen) await reveal();
  await settle();
  test('fresh Reveal starts a new read while the first one is pending',
    await p.evaluate(() => window.test.decryptions.length === 2));
  test('second Reveal finishes independently', await visible.isVisible());
  await p.evaluate(() => window.release());
  await visible.waitFor();
  await change({ address:b });
  await settle();
  test('old plaintext removed from the React Query cache', await p.evaluate(() =>
    [...window.clients].every(client => client.getQueryCache().getAll().every(q => q.state.data?.budget === undefined))));
  assert.deepEqual(failures, []);
  process.stdout.write(`${count} passed, 0 failed. Real React SDK hooks. Simulated wallet, SDK services and RPC.\n`);
} finally {
  await browser.close();
}
