// Run from the repository root. See docs/submission for the isolated test dependencies.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const load = createRequire(resolve('tmp/verifier-tools/package.json'));
const { build } = load('esbuild');
const { chromium } = load('playwright-core');

// Keep the real component, batch planner and receipt label. No wallet or RPC is required.
const test = `
 import React,{useState} from "react";
 import {createRoot} from "react-dom/client";
 import {VerifierTab} from "./app/organizer/[id]/VerifierTab";
 const wallet="0x0000000000000000000000000000000000000001";
 function App(){
   const [epoch,refresh]=useState(0n);
   const [generation,change]=useState(0);
   window.remount=()=>change(g=>g+1);
   window.refresh=refresh;
   return <VerifierTab key={generation} account={wallet} id={4n} campaign={{lastEpoch:epoch,verifier:wallet}} promoters={[wallet]} />;
 }
 createRoot(document.body).render(<App/>);
`;
const mocks = {
  '@zama-fhe/react-sdk': "export const useEncrypt=()=>({mutateAsync:async()=>({encryptedValues:[],inputProof:'0x'})})",
  wagmi: `
    export const useConnection=()=>({address:'0x0000000000000000000000000000000000000001',chainId:97,status:'connected'});
    export const useReadContract=()=>({data:500});
    export const useWriteContract=()=>({mutateAsync:async({args})=>{
      if(!window.reserved)throw new Error('Not reserved');
      window.calls=(window.calls||0)+1;
      window.sent=args[1];
      return '0x'+String(window.sent).padStart(64,'0');
    }});
  `,
  '@/lib/contracts':
    "export {commissionVaultAbi} from './lib/abi/CommissionVault';export const VAULT='0x00',SUPPORTED_CHAIN_ID=97,txUrl=()=>'/tx'",
  '@/lib/useVerifierApi': `
   const row={id:"signup",promoter:"0x0000000000000000000000000000000000000001",createdAt:1};
   export const useVerifierApi=()=>({
    list:async()=>({registrations:[{...row,id:window.reserved?.ids[0]??String(window.sent??0),status:"verified"}],reservation:window.reserved}),
    reserve:async(signal,ids,epoch,call)=>window.reserved={ids,epoch,calls:[call]},
    markBatched:async(signal,ids,epoch,hash)=>{
      if(window.interrupt)throw new Error('Storage interrupted');
      if(hash!=='0x'+String(epoch).padStart(64,'0'))throw new Error('Wrong receipt');
      window.reserved=undefined;
      return [{...row,id:ids[0],status:"batched",epoch}];
    }
   })`,
  '@/lib/useTxAction': `
    import {useState} from 'react';
    export function useTxAction(){
      const [state,set]=useState({phase:'idle'});
      return {state,busy:false,run:async(task)=>{
        const hash=await task({encrypting:()=>set({phase:'encrypting'}),awaitingSignature:()=>set({phase:'awaiting-signature'})});
        set({phase:'done',hash});window.refresh(window.sent);
        return {transactionHash:hash};
      }};
    }`,
};
const { outputFiles } = await build({
  stdin: { contents: test, loader: 'tsx', resolveDir: resolve('app/src') },
  write: false,
  bundle: true,
  jsx: 'automatic',
  alias: { '@': resolve('app/src') },
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [
    {
      name: 'mock-hooks',
      setup(b) {
        b.onResolve({ filter: /.*/ }, ({ path }) =>
          Object.hasOwn(mocks, path) ? { path, namespace: 'mock' } : undefined,
        );
        b.onLoad({ filter: /.*/, namespace: 'mock' }, ({ path }) => ({
          contents: mocks[path],
          resolveDir: resolve('app/src'),
        }));
      },
    },
  ],
});
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  channel: process.env.CHROME_PATH ? undefined : 'chrome',
});
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(4000);
  p.on('pageerror', (e) => process.stderr.write(e.message + '\n'));
  await p.route('**/*', (r) =>
    r.request().url() === 'https://automata.test/'
      ? r.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' })
      : r.abort(),
  );
  await p.goto('https://automata.test/');
  await p.addScriptTag({ content: outputFiles[0].text });
  await p.getByRole('button', { name: 'Load registrations' }).click();
  for (let i = 1; i <= 2; i++) {
    await p.getByRole('button', { name: 'Encrypt and send batch (1 signups)' }).click();
    await p.getByText('2. Send batch for epoch ' + (i + 1), { exact: true }).waitFor();
    const result = await p.getByRole('status').innerText();
    assert.equal(await p.evaluate(() => Number(window.sent)), i);
    process.stdout.write('Sent ' + i + ', next ' + (i + 1) + ', receipt label ' + result + '\n');
    assert.ok(result.startsWith('Epoch ' + i + ' recorded.'), 'Receipt must keep the submitted epoch');
    if (i === 1) await p.getByRole('button', { name: 'Reload registrations' }).click();
  }
  const loadRows = p.getByRole('button', { name: 'Load registrations' });
  const send = p.getByRole('button', { name: 'Encrypt and send batch (1 signups)' });
  const retry = p.getByRole('button', { name: 'Retry marking as batched' });
  await p.evaluate(() => {
    window.interrupt = true;
  });
  await p.getByRole('button', { name: 'Reload registrations' }).click();
  await send.click();
  await retry.waitFor();
  assert.equal(await send.isDisabled(), true);
  await p.evaluate(() => window.remount());
  await loadRows.click();
  await retry.waitFor();
  assert.equal(await send.isDisabled(), true);
  assert.equal(await p.getByText('Retry reserved epoch 3').count(), 0);
  const original = await p.getByLabel('Batch transaction hash').inputValue();
  assert.equal(original, '0x' + '3'.padStart(64, '0'));
  await p.evaluate(() => {
    window.interrupt = false;
    localStorage.clear();
    window.remount();
  });
  await loadRows.click();
  await retry.waitFor();
  assert.equal(await retry.isDisabled(), true);
  await p.getByLabel('Batch transaction hash').fill(original);
  await retry.click();
  await p.getByText('1 signups already counted in earlier batches.').waitFor();
  assert.equal(await p.evaluate(() => window.calls), 3);
  assert.equal(await p.evaluate(() => window.reserved), undefined);
  process.stdout.write(
    'Epoch 3 recovered after remount and lost browser storage. Exactly 3 wallet submissions across 3 epochs.\n',
  );
} finally {
  await browser.close();
}
