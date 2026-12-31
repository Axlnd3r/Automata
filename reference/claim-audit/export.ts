import { readFile, writeFile } from 'node:fs/promises';
import { check, type Evidence } from '../../app/src/lib/claim-audit/trace.ts';
import { verify } from '../../app/src/lib/claim-audit/verify.ts';
import { hashes, source } from './source.ts';

// Ship public data only. The standalone collector's filesystem and RPC configuration stay out of Next.js.
const input = JSON.parse(await readFile('reports/claim-audit/snapshot.json', 'utf8')) as Evidence;
verify(input, source.context);
check(input.states.map((s) => s.id).join(',') === '1,3,4', 'Collect the default documented campaigns first.');
check(
  input.rows.every((r) => hashes.includes(r.hash)),
  'Unexpected transaction outside the evidence file.',
);
check(!JSON.stringify(input).includes('"inputProof"'), 'Remove proof bytes before exporting the snapshot.');

const dir = 'app/src/lib/claim-audit/';
const lines = (values: readonly object[]) => values.map((v) => JSON.stringify(v)).join(',\n');
const rows = input.rows.map(({ ops, ...row }) => JSON.stringify(row).slice(0, -1) + ',"ops":[\n' + lines(ops) + '\n]}');
const { context, block, blockHash, states } = input;
await writeFile(
  dir + 'snapshot.json',
  JSON.stringify({ context, block, blockHash }).slice(0, -1) +
    ',"rows":[\n' +
    rows.join(',\n') +
    '\n],"states":[\n' +
    lines(states) +
    '\n]}\n',
);
await writeFile(dir + 'executor-events.json', '[\n' + lines(source.executorAbi) + '\n]\n');
