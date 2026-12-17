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
   window.refresh=refresh;
   return <VerifierTab account={wallet} id={4n} campaign={{lastEpoch:epoch,verifier:wallet}} promoters={[wallet]} />;
 }
 createRoot(document.body).render(<App/>);
`;
const mocks = {
  '@zama-fhe/react-sdk': "export const useEncrypt=()=>({mutateAsync:async()=>({encryptedValues:[],inputProof:'0x'})})",
  wagmi:
    "export const useReadContract=()=>({data:500});export const useWriteContract=()=>({mutateAsync:async({args})=>{window.sent=args[1];return '0x'+String(window.sent).padStart(64,'0')}})",
  '@/lib/contracts': "export const commissionVaultAbi=[],VAULT='0x00',SUPPORTED_CHAIN_ID=97,txUrl=()=>'/tx'",
  '@/lib/useVerifierApi': `
   const row={id:"signup",promoter:"0x0000000000000000000000000000000000000001",createdAt:1};
   export const useVerifierApi=()=>({
    list:async()=>[{...row,id:String(window.sent??0),status:"verified"}],
    markBatched:async(ids,epoch)=>[{...row,id:ids[0],status:"batched",epoch}]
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
  await p.route('**/*', (r) => r.abort());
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
} finally {
  await browser.close();
}
