import type { Hex } from 'viem';
import { collect, type Source } from './rpc.ts';
import { check, type Evidence } from './trace.ts';
import { verify, type Claim } from './verify.ts';

declare const SAVED: Evidence;
declare const CONFIG: Source;
declare const MANIFEST: Hex[];
function byId(id: string) {
  const el = document.getElementById(id);
  check(!!el, 'Missing report element ' + id);
  return el;
}
const pick = byId('pick') as HTMLSelectElement;
const launcher = byId('live') as HTMLButtonElement;
const explorer = 'https://testnet.bscscan.com/';
const statusBox = byId('status'),
  experiment = byId('experiment');
const short = (x: string) => x.slice(0, 9) + '…' + x.slice(-6);
let current: Evidence;
let claims: Claim[] = [];
function node(tag: string, text: string, style = '') {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = style;
  return el;
}
function tx(hash: Hex, title: string) {
  const a = document.createElement('a');
  a.textContent = title;
  a.target = '_blank';
  a.rel = 'noopener';
  a.href = explorer + 'tx/' + hash;
  return a;
}
function show() {
  const c = claims[pick.selectedIndex];
  const rows = current.rows.filter((r) => r.id === c.id);
  const state = current.states.find((s) => s.id === c.id);
  check(!!state, 'Missing campaign state');
  const count = state.members.length;
  byId('claim').replaceChildren(
    tx(c.hash, short(c.hash)),
    node('span', '  /  ' + String(c.operations) + ' claim operations', 'meta'),
  );
  byId('scope').textContent =
    'Campaign ' +
    c.id +
    ' · ' +
    String(count) +
    ' promoter' +
    (count === 1 ? '' : 's') +
    ' · ' +
    String(rows.length) +
    ' receipts';
  byId('links').replaceChildren(
    ...rows.map((r) => {
      const li = node('li', '');
      li.append(tx(r.hash, r.kind), node('span', '  ' + short(r.hash), 'meta'));
      return li;
    }),
  );
  const stages: [string, string, Record<string, Hex>][] = [
    [
      'Bind inputs to the campaign',
      'rate = min(input, 100 × 10⁶)\npending += min(count, 500)',
      { rate: c.rate, pending: c.pending },
    ],
    ['Compute the obligation', 'owed = rate × uint64(pending)', { owed: c.owed }],
    [
      'Use the campaign budget',
      'covered = owed ≤ budget\nrequested = select(covered, owed, 0)',
      { covered: c.covered, requested: c.requested },
    ],
    [
      'Follow the token transfer',
      'sent = select(tokenBalance ≥ requested, requested, 0)',
      { requested: c.requested, sent: c.sent },
    ],
    [
      'Update the vault from sent',
      'pending′ = select(sent = owed, 0, pending)\nbudget′ = budget − sent\npaid′ = paid + sent\npaidTo′ = paidTo + sent',
      {
        sent: c.sent,
        settled: c.settled,
        pendingAfter: c.pendingAfter,
        budgetAfter: c.budgetAfter,
        paidAfter: c.paidAfter,
        paidToAfter: c.paidToAfter,
      },
    ],
  ];
  byId('steps').replaceChildren(
    ...stages.map(([title, formula, values], i) => {
      const detail = document.createElement('details');
      detail.open = i === 3;
      const heading = node('summary', '');
      heading.append(node('span', '0' + String(i + 1), 'num'), title);
      const eq = node('code', formula, 'eq');
      eq.style.whiteSpace = 'pre-wrap';
      const data = node('dl', '');
      for (const [k, v] of Object.entries(values)) {
        const value = node('dd', '');
        value.append(node('code', v));
        data.append(node('dt', k), value);
      }
      detail.append(heading, eq, data);
      return detail;
    }),
  );
  experiment.textContent = 'The original evidence stays unchanged.';
  experiment.dataset.active = 'false';
}
function render(snapshot: Evidence, mode: string) {
  const next = verify(snapshot, CONFIG.context);
  check(
    snapshot.rows.length === MANIFEST.length && snapshot.rows.every((r, i) => r.hash === MANIFEST[i]),
    'The campaign history has changed.',
  );
  const selected = pick.value;
  current = snapshot;
  claims = next;
  pick.replaceChildren(...claims.map((c) => new Option('Campaign ' + c.id + ' · ' + short(c.promoter), c.hash)));
  if (claims.some((c) => c.hash === selected)) pick.value = selected;
  show();
  const operations = snapshot.rows.reduce((sum, r) => sum + r.ops.length, 0);
  const handles = snapshot.states.reduce((sum, s) => sum + 3 + 3 * s.members.length, 0);
  statusBox.dataset.warn = 'false';
  statusBox.textContent =
    mode +
    ' · Rule match · Block ' +
    String(snapshot.block) +
    ' · ' +
    String(claims.length) +
    ' claims · ' +
    String(operations) +
    ' operations · ' +
    String(handles) +
    ' final handles';
  for (const id of ['save', 'test']) (byId(id) as HTMLButtonElement).disabled = false;
}
pick.onchange = show;
byId('test').onclick = () => {
  const c = claims[pick.selectedIndex];
  const copy = structuredClone(current);
  const entry = copy.rows.find((r) => r.hash === c.hash)?.ops.at(-2);
  check(entry?.name === 'FheSub', 'No budget operation');
  entry.args.rhs = c.requested;
  experiment.dataset.active = 'true';
  try {
    verify(copy, CONFIG.context);
    experiment.textContent = 'Unexpected acceptance. Do not rely on this check.';
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    experiment.textContent = message.includes('budget must use sent')
      ? 'Altered copy rejected · ' + message
      : 'Test inconclusive · ' + message;
  }
};
byId('save').onclick = () => {
  const a = document.createElement('a');
  const blob = new Blob([JSON.stringify(current, null, 2)], { type: 'application/json' });
  a.href = URL.createObjectURL(blob);
  a.download = 'automata-public-' + String(current.block) + '.json';
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
  }, 1000);
};
byId('offline').onclick = () => {
  render(SAVED, 'Saved snapshot');
};
launcher.onclick = async () => {
  const restore = byId('offline') as HTMLButtonElement;
  launcher.disabled = restore.disabled = true;
  statusBox.textContent = 'Reading receipts and vault state from BSC testnet. The previous report remains below.';
  try {
    const data = await collect(CONFIG, MANIFEST);
    render(data, 'Live RPC');
  } catch (e) {
    statusBox.dataset.warn = 'true';
    statusBox.textContent =
      'Live check unavailable. Still showing the previous report at block ' +
      String(current.block) +
      '. ' +
      (e instanceof Error ? e.message : String(e)).slice(0, 230);
  } finally {
    launcher.disabled = restore.disabled = false;
  }
};
(byId('vault') as HTMLAnchorElement).href = explorer + 'address/' + CONFIG.context.vault;
try {
  render(SAVED, 'Saved snapshot');
} catch (e) {
  statusBox.dataset.warn = 'true';
  statusBox.textContent = 'Snapshot rejected. Regenerate the evidence. ' + (e instanceof Error ? e.message : String(e));
  for (const id of ['test', 'save', 'live', 'offline']) (byId(id) as HTMLButtonElement).disabled = true;
}
