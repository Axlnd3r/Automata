import { readFile, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { source } from './source.ts';
import type { Evidence } from '../../app/src/lib/claim-audit/trace.ts';
import { verify } from '../../app/src/lib/claim-audit/verify.ts';

const path = 'reports/claim-audit/';
const input = JSON.parse(await readFile(path + 'snapshot.json', 'utf8')) as Evidence;
verify(input, source.context);
const result = await build({
  entryPoints: ['reference/claim-audit/panel.ts'],
  format: 'iife',
  bundle: true,
  write: false,
  platform: 'browser',
  target: 'es2022',
  minify: true,
  legalComments: 'inline',
  define: {
    SAVED: JSON.stringify(input),
    CONFIG: JSON.stringify(source),
    MANIFEST: JSON.stringify(input.rows.map((r) => r.hash)),
  },
});
const html = await readFile('reference/claim-audit/inspector.html', 'utf8');
const script = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
await writeFile(
  path + 'index.html',
  html.replace('/*BUNDLE*/', () => script),
);
process.stdout.write('Wrote ' + path + 'index.html\n');
