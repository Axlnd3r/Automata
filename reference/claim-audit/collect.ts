import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { isHash } from 'viem';
import { hashes, source } from './source.ts';
import { collect } from '../../app/src/lib/claim-audit/rpc.ts';
import { verify } from '../../app/src/lib/claim-audit/verify.ts';
import { check } from '../../app/src/lib/claim-audit/trace.ts';
const dir = 'reports/claim-audit';
try {
  const args = process.argv.slice(2);
  check(
    args.length === 0 || (args.length === 2 && args[0] === '--history'),
    'Usage: node reference/claim-audit/collect.ts [--history hashes.txt]',
  );
  const list = args.length ? (await readFile(args[1], 'utf8')).trim().split(/\s+/) : hashes;
  check(
    list.length > 0 && list.every((x) => isHash(x)) && new Set(list).size === list.length,
    'Provide unique public transaction hashes, one per line.',
  );
  const input = await collect(source, list);
  const claims = verify(input, source.context);
  if (args.length)
    check(list.length === input.rows.length, 'Only include vault history for the campaigns with claims.');
  else
    check(
      claims.length === 3 && input.states.map((s) => s.id).join(',') === '1,3,4',
      'unexpected claim set for this evidence revision',
    );
  await mkdir(dir, { recursive: true });
  await writeFile(dir + '/snapshot.json', JSON.stringify(input, null, 2) + '\n');
  process.stdout.write(
    JSON.stringify(
      {
        chain: input.context.chain,
        block: input.block,
        blockHash: input.blockHash,
        runtime: input.context.runtime,
        receiptsRead: list.length,
        receiptsChecked: input.rows.length,
        operations: input.rows.reduce((sum, r) => sum + r.ops.length, 0),
        stateHandles: input.states.reduce((sum, s) => sum + 3 + 3 * s.members.length, 0),
        claims: claims.map((c) => ({ campaign: c.id, tx: c.hash, claimOps: c.operations })),
        status: 'RULE MATCH',
        disclosure: 'No plaintext or payout outcome checked',
      },
      null,
      2,
    ) + '\n',
  );
} catch (e) {
  process.stderr.write(
    'Could not verify this evidence. Check the RPC, history and deployment. ' +
      (e instanceof Error ? e.message : String(e)) +
      '\n',
  );
  process.exitCode = 1;
}
