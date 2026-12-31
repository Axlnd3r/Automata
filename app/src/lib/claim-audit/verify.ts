import type { Address, Hex } from 'viem';
import { check, Trace, word, type Context, type Evidence, type Row, type State } from './trace.ts';

export interface Claim {
  id: string;
  hash: Hex;
  promoter: Address;
  operations: number;
  rate: Hex;
  pending: Hex;
  owed: Hex;
  covered: Hex;
  requested: Hex;
  sent: Hex;
  settled: Hex;
  pendingAfter: Hex;
  budgetAfter: Hex;
  paidAfter: Hex;
  paidToAfter: Hex;
}

function settle(t: Trace, state: State): Claim {
  const {
    row,
    context: { vault, token },
  } = t;
  const member = state.members.find((m) => m.address === row.sender);
  check(!!member && row.sender === row.fields.promoter, 'claimant identity');
  const { rate, pending, address: promoter } = member;
  const wide = t.next('Cast', vault, { ct: pending, toType: '5' }, 'pending width');
  const owed = t.binary('FheMul', rate, wide, 'rate × pending');
  const covered = t.binary('FheLe', owed, state.budget, 'campaign coverage');
  const requested = t.choose(covered, owed, t.zero(), 'all-or-zero payment');
  check(row.transfers.length === 1, 'expected one token transfer');
  const { sent } = t.transfer(requested, vault, promoter, 0);
  const settled = t.binary('FheEq', sent, owed, 'settlement equality');
  member.pending = t.choose(settled, t.zero('4'), pending, 'pending retention');
  member.paidTo = t.binary('FheAdd', member.paidTo, sent, 'paidTo must use sent');
  state.budget = t.binary('FheSub', state.budget, sent, 'budget must use sent');
  state.paid = t.binary('FheAdd', state.paid, sent, 'paid must use sent');
  check(token !== vault, 'conflicting contracts');
  return {
    id: state.id,
    hash: row.hash,
    promoter,
    operations: row.ops.length,
    rate,
    pending,
    owed,
    covered,
    requested,
    sent,
    settled,
    pendingAfter: member.pending,
    budgetAfter: state.budget,
    paidAfter: state.paid,
    paidToAfter: member.paidTo,
  };
}

function fund(t: Trace, state: State) {
  const { vault, token } = t.context;
  const who = state.organizer;
  check(t.row.transfers.length === 2, 'expected funding and callback refund logs');
  const deposit = t.transfer(t.input(who, '5', token), who, vault, 0);
  state.budget = t.binary('FheAdd', state.budget, deposit.sent, 'funded budget');
  state.funded = t.binary('FheAdd', state.funded, deposit.sent, 'funded total');
  const accepted = t.next('TrivialEncrypt', vault, { pt: '1', toType: '0' }, 'callback acceptance');
  const refundable = t.choose(accepted, t.zero('5', token), deposit.sent, 'callback refund', token);
  const refund = t.transfer(refundable, vault, who, 1, deposit.afterCredit, deposit.afterDebit);
  t.binary('FheSub', deposit.sent, refund.sent, 'net token amount', token);
}

function advance(t: Trace, current: State, snapshot: State, claims: Claim[]) {
  const { kind, sender, fields, transfers } = t.row;
  const expected = kind === 'BatchRecorded' ? current.verifier : current.organizer;
  check(kind === 'Claimed' || sender === expected, 'unexpected transaction signer');
  if (kind !== 'Funded' && kind !== 'Claimed') check(transfers.length === 0, 'unexpected transfer');
  switch (kind) {
    case 'PromotersAdded': {
      const total = Number(fields.total);
      check(
        Number.isInteger(total) && total >= current.members.length && total <= snapshot.members.length && total <= 20,
        'roster size',
      );
      while (current.members.length < total) {
        const address = snapshot.members[current.members.length].address;
        const rate = t.cap(t.input(current.organizer, '5'), 100_000_000n);
        current.members.push({ address, rate, pending: t.zero('4'), paidTo: t.zero() });
      }
      break;
    }
    case 'BatchRecorded':
      check(BigInt(fields.epoch) > BigInt(current.epoch), 'epoch must increase');
      current.epoch = fields.epoch;
      for (const m of current.members) {
        const count = t.cap(t.input(current.verifier, '4'), 500n);
        m.pending = t.binary('FheAdd', m.pending, count, 'pending referrals in roster order');
      }
      break;
    case 'Funded':
      fund(t, current);
      break;
    case 'Claimed':
      claims.push(settle(t, current));
      break;
    case 'AuditorGranted':
      break;
    default:
      throw new Error('Unsupported vault event ' + kind + '. Supply the correct campaign history.');
  }
}

function compare(current: State, expected: State) {
  for (const key of ['epoch', 'funded', 'paid', 'budget'] as const) {
    check(current[key] === expected[key], 'snapshot mismatch · ' + key);
  }
  check(current.members.length === expected.members.length, 'incomplete roster');
  for (const [i, m] of current.members.entries()) {
    for (const key of ['rate', 'pending', 'paidTo'] as const) {
      check(m[key] === expected.members[i][key], 'snapshot mismatch · promoter ' + String(i + 1) + ' ' + key);
    }
  }
}

function ordered(rows: Row[], block: number, ctx: Context) {
  let lastBlock = 0,
    lastIndex = -1;
  const seen = new Set<string>();
  for (const r of rows) {
    word(r.hash, 'transaction');
    check(!seen.has(r.hash), 'duplicate receipt');
    seen.add(r.hash);
    check(
      Number.isSafeInteger(r.block) &&
        Number.isSafeInteger(r.position) &&
        r.position >= 0 &&
        r.block <= block &&
        (r.block > lastBlock || (r.block === lastBlock && r.position > lastIndex)),
      'receipt order or block',
    );
    lastBlock = r.block;
    lastIndex = r.position;
    check(r.target === (r.kind === 'Funded' ? ctx.token : ctx.vault), 'unexpected call target');
    check(r.fields.id === r.id, 'campaign identity');
    check(
      r.ops.every((o, i) => Number.isSafeInteger(o.log) && o.log >= 0 && (i === 0 || o.log > r.ops[i - 1].log)),
      'executor log order',
    );
    if (r.kind !== 'Funded')
      check(
        r.ops.every((o) => o.log < r.at),
        'vault event out of order',
      );
  }
}

export function verify(input: Evidence, pin: Context) {
  check(pin.chain === 97 && input.context.chain === 97, 'BSC testnet required');
  for (const k of ['vault', 'token', 'executor', 'runtime'] as const) check(pin[k] === input.context[k], 'wrong ' + k);
  word(input.blockHash, 'snapshot block');
  ordered(input.rows, input.block, pin);
  check(
    input.states.length > 0 && new Set(input.states.map((s) => s.id)).size === input.states.length,
    'invalid campaign set',
  );
  check(
    input.rows.every((r) => input.states.some((s) => s.id === r.id)),
    'missing snapshot',
  );
  const claims: Claim[] = [];
  for (const s of input.states) {
    const history = input.rows.filter((r) => r.id === s.id);
    const first = history.at(0);
    const rest = history.slice(1);
    check(
      first?.kind === 'CampaignCreated' &&
        first.sender === s.organizer &&
        first.fields.organizer === s.organizer &&
        first.fields.verifier === s.verifier &&
        first.transfers.length === 0,
      'missing or inconsistent campaign creation',
    );
    const creation = new Trace(first, pin);
    const current: State = {
      ...s,
      members: [],
      epoch: '0',
      budget: creation.zero(),
      funded: creation.zero(),
      paid: creation.zero(),
    };
    creation.finish();
    for (const r of rest) {
      const t = new Trace(r, pin);
      try {
        advance(t, current, s, claims);
        t.finish();
      } catch (e) {
        throw new Error('Campaign ' + s.id + ' · ' + r.kind + ' · ' + (e instanceof Error ? e.message : String(e)), {
          cause: e,
        });
      }
    }
    compare(current, s);
  }
  check(claims.length > 0, 'no claim to verify');
  return claims;
}

/** Try the wrong debit on a copy. Only rejection by this specific rule is a successful control. */
export function testBudgetLink(input: Evidence, pin: Context, claim: Claim) {
  const copy = structuredClone(input);
  const debit = copy.rows.find((r) => r.hash === claim.hash)?.ops.at(-2);
  check(debit?.name === 'FheSub', 'No budget operation');
  debit.args.rhs = claim.requested;
  try {
    verify(copy, pin);
  } catch (error) {
    if (error instanceof Error && error.message.includes('budget must use sent')) return;
    throw error;
  }
  throw new Error('The altered debit was accepted. Do not rely on this report.');
}
