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
  import { VerifierTab } from "./app/organizer/[id]/VerifierTab";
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
          {window.test.verifier ? (
            <VerifierTab id={BigInt(window.test.id)} account={window.test.address}
              campaign={{lastEpoch:0n,verifier:window.a}} promoters={[window.a]} />
          ) : <>
          <section id="promoter"><PromoterCampaign /></section>
          <section id="access"><PublicCampaign /></section>
          <section id="single">
            <EncryptedValue label="Test row" handle={handle} contractAddress={contract} format={String} />
          </section>
          </>}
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
      contract:window.a, permit, writes:[], decryptions:[], reads:[], values:{}, claimed:false };
    window.update({});
  };
`;

const mocks = {
  'next/navigation': 'export const useParams=()=>({id:window.test.id})',
  'next/link': 'export default ({children})=>children',
  '@/components/ActivityList': 'export const ActivityList=()=>null, useActivity=()=>({})',
  '@/components/CampaignSummary': 'export const CampaignSummary=()=>null',
  '@/lib/contracts': `
    export {commissionVaultAbi} from "./lib/abi/CommissionVault";
    export const confidentialTokenAbi=[], TOKEN="0x"+"3".repeat(40), VAULT="0x"+"4".repeat(40),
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
    export class NotEntitledError extends Error {}
    export class ZamaSDK {
      async encrypt() {
        await window.block("encrypt");
        return {encryptedValues:["0x"+"1".repeat(64)],inputProof:"0x1234"};
      }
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
        if (window.test.denied) throw new NotEntitledError("Account is not entitled to decrypt.");
        if (window.test.decryptFailures > 0) {
          window.test.decryptFailures--;
          throw new Error("Relayer POST failed with HTTP 400");
        }
        return {[h]:({pending:3n,paid:6000000n,budget:14000000n,rate:2000000n,...window.test.values})[h]??0n};
      }};
    }
  `,
  wagmi: `
    export const useConnection=()=>({...window.test,status:window.test.address?"connected":"disconnected"});
    export const useReadContract=({functionName})=>functionName==="MAX_REFERRALS_PER_EPOCH"?{data:500}:{};
    export const useSignMessage=()=>({mutateAsync:async({message})=>{
      window.test.signatures.push(message);
      await window.block("sign");
      return "0x"+"1".repeat(130);
    }});
    export const usePublicClient=()=>({
      getBlockNumber:async()=>100n,
      waitForTransactionReceipt:async({hash})=>{
        await window.block("receipt");
        return {status:"success",transactionHash:hash,blockNumber:101n};
      },
      readContract:async({functionName,blockNumber})=>{
        if(functionName==="isAllowed"){ await window.block("acl"); return true; }
        window.test.reads.push([functionName,blockNumber,window.test.claimed]);
        if (window.test.noHistory && blockNumber === 101n) throw new Error("missing trie node");
        if(functionName==="pendingReferralsOf") return window.test.claimed?"remaining":"pending";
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
  jsx: 'automatic',
  alias: { '@': src },
  write: false,
  bundle: true,
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [
    {
      name: 'offline-wallet',
      setup(b) {
        b.onResolve({ filter: /^\.\/contracts$/ }, () => ({ path: '@/lib/contracts', namespace: 'mock' }));
        b.onResolve({ filter: /.*/ }, ({ path }) =>
          Object.hasOwn(mocks, path) ? { path, namespace: 'mock' } : undefined,
        );
        b.onResolve({ filter: /^\.\/activity$/ }, () => ({ path: 'activity', namespace: 'mock' }));
        b.onLoad({ filter: /.*/, namespace: 'mock' }, ({ path }) => ({
          contents: path === 'activity' ? 'export const logActivity=async()=>true' : mocks[path],
          resolveDir: src,
        }));
      },
    },
  ],
});

export async function runWalletChecks(checks) {
  const browser = await chromium.launch(
    process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' },
  );
  try {
    const p = await browser.newPage();
    p.setDefaultTimeout(4000);
    await p.route('**/*', (r) => r.abort());
    const failures = [];
    let count = 0;
    p.on('pageerror', (e) => failures.push(e.message));
    await p.addScriptTag({ content: outputFiles[0].text });
    assert.deepEqual(failures, [], "The offline application must initialize before starting a session.");
    const test = (name, ok) => {
      count++;
      if (!ok) failures.push(name);
      process.stdout.write(`${ok ? 'PASS' : 'FAIL'} ${name}\n`);
    };
    const start = async (gate = null) => {
      await p.evaluate((g) => window.start(g, g !== 'permit'), gate);
      await settle();
    };
    const change = (delta) => p.evaluate((d) => window.update(d), delta);
    const settle = () =>
      p.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const finish = async (delta) => {
      await p.waitForFunction(() => !!window.release);
      await change(delta);
      await p.evaluate(() => window.release());
      await settle();
    };
    const claim = () => p.getByRole('button', { name: 'Claim', exact: true }).click();
    await checks({ p, claim, change, finish, settle, start, test });
    assert.deepEqual(failures, []);
    process.stdout.write(`${count} passed, 0 failed. Real React SDK hooks. Simulated wallet, SDK services and RPC.\n`);
  } finally {
    await browser.close();
  }
}
