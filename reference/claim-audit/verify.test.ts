import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { type TransactionReceipt, zeroHash } from 'viem';
import { hashes, source } from './source.ts';
import { decode } from '../../app/src/lib/claim-audit/rpc.ts';
import type { Evidence, Row } from '../../app/src/lib/claim-audit/trace.ts';
import { verify } from '../../app/src/lib/claim-audit/verify.ts';
function required<T>(value: T | undefined): T {
  assert.ok(value !== undefined);
  return value;
}
const captured = JSON.parse(readFileSync('reports/claim-audit/snapshot.json', 'utf8')) as Evidence;
const run = (s: Evidence) => verify(s, source.context);
void test('the web app ships a replayable public capture and the installed executor events', () => {
  const dir = 'app/src/lib/claim-audit/';
  const shipped = JSON.parse(readFileSync(dir + 'snapshot.json', 'utf8')) as Evidence;
  assert.deepEqual(JSON.parse(readFileSync(dir + 'executor-events.json', 'utf8')), source.executorAbi);
  assert.deepEqual(shipped.context, source.context);
  assert.deepEqual(run(shipped), run(captured));
  assert.deepEqual(shipped.rows, captured.rows);
  assert.ok(shipped.rows.every((r) => hashes.includes(r.hash)));
  assert.ok(!JSON.stringify(shipped).includes('"inputProof"'));
});
const pick = (e: Evidence, kind: string) => required(e.rows.find((r) => r.kind === kind && r.id === '1'));
const claim = (e: Evidence) => pick(e, 'Claimed');
const result = (e: Evidence) => run(e)[0];
const bad = (name: string, apply: (e: Evidence) => void, reason: RegExp) =>
  test(name, () => {
    const copy = structuredClone(captured);
    apply(copy);
    assert.throws(() => run(copy), reason);
  });

void test('replays the three real documented claims, both token credit paths and all public handles', () => {
  const found = run(captured);
  assert.deepEqual(
    found.map((x) => [x.id, x.operations]),
    [
      ['1', 18],
      ['3', 18],
      ['4', 17],
    ],
  );
  assert.equal(captured.rows.length, 18);
  assert.equal(
    captured.rows.reduce((s, r) => s + r.ops.length, 0),
    162,
  );
  for (const c of found) {
    const row = required(captured.rows.find((r) => r.hash === c.hash));
    assert.equal(c.sent, row.transfers[0].amount);
    assert.notEqual(c.sent, c.requested);
    assert.equal(c.paidAfter, required(captured.states.find((s) => s.id === c.id)).paid);
  }
});
void test('replay is deterministic and leaves its input unchanged', () => {
  const before = structuredClone(captured);
  assert.deepEqual(run(captured), run(captured));
  assert.deepEqual(captured, before);
});
void test('a self-contained campaign history also replays independently', () => {
  for (const state of captured.states) {
    const part = { ...captured, states: [state], rows: captured.rows.filter((r) => r.id === state.id) };
    assert.deepEqual(
      run(part),
      run(captured).filter((c) => c.id === state.id),
    );
  }
});
void test('a deployment receipt without vault activity is ignored', () => {
  const deployment: TransactionReceipt = {
    transactionHash: zeroHash,
    status: 'success',
    logs: [],
    to: null,
    from: source.context.vault,
    contractAddress: source.context.vault,
    blockHash: zeroHash,
    blockNumber: 1n,
    transactionIndex: 0,
    cumulativeGasUsed: 1n,
    gasUsed: 1n,
    effectiveGasPrice: 1n,
    logsBloom: '0x',
    type: 'legacy',
  };
  assert.equal(decode(source, deployment, zeroHash), undefined);
  assert.throws(() => decode(source, { ...deployment, status: 'reverted' }, zeroHash), /reverted/);
});

const wrong = result(captured).requested;
void bad(
  'wrong chain',
  (e) => {
    e.context.chain = 56;
  },
  /chain|testnet/,
);
void bad(
  'different runtime',
  (e) => {
    e.context.runtime = zeroHash;
  },
  /runtime/,
);
void bad(
  'out of order',
  (e) => {
    e.rows.reverse();
  },
  /order/,
);
void bad(
  'duplicate receipt',
  (e) => {
    e.rows.splice(1, 0, e.rows[0]);
  },
  /duplicate/,
);
void bad(
  'missing batch',
  (e) => {
    e.rows = e.rows.filter((r) => r !== pick(e, 'BatchRecorded'));
  },
  /pending width/,
);
void bad(
  'missing funding',
  (e) => {
    e.rows = e.rows.filter((r) => r !== pick(e, 'Funded'));
  },
  /campaign coverage/,
);
void bad(
  'unknown transition',
  (e) => {
    pick(e, 'AuditorGranted').kind = 'Unrecognized';
  },
  /Unsupported/,
);
void bad(
  'wrong signer',
  (e) => {
    claim(e).sender = e.context.token;
  },
  /claimant/,
);
void bad(
  'wrong token recipient',
  (e) => {
    claim(e).transfers[0].to = e.context.vault;
  },
  /participants/,
);
void bad(
  'missing ERC-7984 transfer',
  (e) => {
    claim(e).transfers = [];
  },
  /one token/,
);
void bad(
  'wrong rate cap',
  (e) => {
    pick(e, 'PromotersAdded').ops[1].args.rhs = wrong;
  },
  /input cap/,
);
void bad(
  'wrong referral origin',
  (e) => {
    pick(e, 'BatchRecorded').ops[0].args.userAddress = e.context.token;
  },
  /input binding/,
);
void bad(
  'wrong funding acceptance',
  (e) => {
    required(pick(e, 'Funded').ops.find((o) => o.args.toType === '0')).args.pt = '0';
  },
  /callback acceptance/,
);
void bad(
  'inverted encrypted payment branch',
  (e) => {
    claim(e).ops[4].args.ifFalse = claim(e).ops[4].args.ifTrue;
  },
  /all-or-zero/,
);
void bad(
  'wrong transfer event amount',
  (e) => {
    claim(e).transfers[0].amount = wrong;
  },
  /transfer does not match/,
);
void bad(
  'wrong callback sender',
  (e) => {
    required(pick(e, 'Funded').ops.find((o) => o.caller === e.context.vault)).caller = e.context.token;
  },
  /funded budget/,
);
void bad(
  'clearing pending on a failed claim',
  (e) => {
    const x = required(claim(e).ops.at(-4));
    x.args.ifFalse = x.args.ifTrue;
  },
  /pending retention/,
);
for (const [i, label] of [
  [-3, 'paidTo'],
  [-2, 'budget'],
  [-1, 'paid'],
] as const) {
  void bad(
    label + ' must use the transferred handle',
    (e) => {
      required(claim(e).ops.at(i)).args.rhs = wrong;
    },
    new RegExp(label + ' must use sent'),
  );
}
void bad(
  'wrong total at snapshot',
  (e) => {
    e.states[0].paid = wrong;
  },
  /snapshot mismatch/,
);
void bad(
  'wrong promoter pending at snapshot',
  (e) => {
    e.states[0].members[0].pending = wrong;
  },
  /snapshot mismatch/,
);
void bad(
  'wrong roster order',
  (e) => {
    e.states[0].members.reverse();
  },
  /pending width · Cast.ct does not match/,
);
void bad(
  'wrong rate in multiplication',
  (e) => {
    claim(e).ops[1].args.lhs = wrong;
  },
  /rate × pending · FheMul.lhs does not match/,
);
void bad(
  'missing final operation',
  (e) => {
    claim(e).ops.pop();
  },
  /paid must use/,
);
void bad(
  'extra executor log',
  (e) => {
    const r: Row = claim(e);
    r.ops.push({ ...r.ops[0], log: r.at - 1 });
  },
  /unexpected executor|out of order|log order/,
);
