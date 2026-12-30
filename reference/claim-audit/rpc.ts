import {
  createPublicClient,
  http,
  decodeEventLog,
  parseEventLogs,
  getAddress,
  keccak256,
  type Abi,
  type Hex,
  type TransactionReceipt,
} from 'viem';
import { commissionVaultAbi as abi } from '../../app/src/lib/abi/CommissionVault.ts';
import { mockConfidentialTokenAbi as tokenAbi } from '../../app/src/lib/abi/MockConfidentialToken.ts';
import { check, word, type Context, type Evidence, type Row, type State, type Operation } from './trace.ts';

export interface Source {
  context: Context;
  executorAbi: Abi;
  url: string;
}
function fields(input: object): Record<string, string> {
  return Object.fromEntries(
    Object.entries(input)
      .filter(([k]) => k !== 'inputProof')
      .map(([k, v]) => [k, String(v)]),
  );
}
export function decode(source: Source, r: TransactionReceipt, hash: Hex): Row | undefined {
  const { vault, token, executor } = source.context;
  check(r.transactionHash === hash && r.status === 'success', 'missing or reverted receipt ' + hash);
  const vaultLogs = r.logs.filter((l) => getAddress(l.address) === vault);
  if (!vaultLogs.length) return;
  check(r.to !== null, 'unexpected event in a deployment');
  check(vaultLogs.length === 1, 'multi-action receipt unsupported');
  const [action] = parseEventLogs({ abi, logs: vaultLogs, strict: true });
  check(!!action, 'unknown vault event');
  const ops: Operation[] = [];
  for (const log of r.logs) {
    check(
      !log.removed &&
        log.transactionHash === hash &&
        log.blockHash === r.blockHash &&
        log.blockNumber === r.blockNumber,
      'log identity mismatch',
    );
    if (getAddress(log.address) !== executor) continue;
    const event = decodeEventLog({ abi: source.executorAbi, topics: log.topics, data: log.data, strict: true });
    check(!!event.args && !!event.eventName, 'executor event without operands');
    const { caller, result, ...args } = fields(event.args);
    ops.push({
      name: event.eventName,
      log: log.logIndex,
      caller: getAddress(caller),
      result: word(result, event.eventName),
      args,
    });
  }
  const logs = r.logs.filter((l) => getAddress(l.address) === token);
  const transfers = parseEventLogs({ abi: tokenAbi, logs, eventName: 'ConfidentialTransfer', strict: true }).map(
    (e) => ({ ...e.args, log: e.logIndex }),
  );
  return {
    hash,
    id: String(action.args.id),
    block: Number(r.blockNumber),
    position: r.transactionIndex,
    at: action.logIndex,
    sender: getAddress(r.from),
    target: getAddress(r.to),
    kind: action.eventName,
    fields: fields(action.args),
    ops,
    transfers,
  };
}

export async function collect(source: Source, hashes: Hex[]): Promise<Evidence> {
  const { context } = source;
  const rpc = createPublicClient({ transport: http(source.url, { retryCount: 1, timeout: 12000 }) });
  check((await rpc.getChainId()) === 97, 'RPC must serve chain 97');
  const address = context.vault;
  const blockNumber = (await rpc.getBlockNumber()) - 12n;
  const block = await rpc.getBlock({ blockNumber });
  const contract = { address, abi, blockNumber };
  const code = await rpc.getCode({ address, blockNumber });
  check(!!code && keccak256(code) === context.runtime, 'runtime differs from the pinned Ignition artifact');
  check((await rpc.readContract({ ...contract, functionName: 'TOKEN' })) === context.token, 'vault token mismatch');
  const rows: Row[] = [];
  for (let i = 0; i < hashes.length; i += 3) {
    const batch = await Promise.all(
      hashes.slice(i, i + 3).map(async (hash) => {
        const receipt = await rpc.getTransactionReceipt({ hash });
        return decode(source, receipt, hash);
      }),
    );
    for (const row of batch) if (row) rows.push(row);
  }
  rows.sort((a, b) => a.block - b.block || a.position - b.position);
  const ids = new Set(rows.filter((r) => r.kind === 'Claimed').map((r) => r.id));
  const states: State[] = [];
  for (const id of ids) {
    const cid = BigInt(id);
    const args = [cid] as const;
    const [[organizer, verifier, , , , , , epoch], [budget, funded, paid], roster] = await Promise.all([
      rpc.readContract({ ...contract, functionName: 'campaign', args }),
      rpc.readContract({ ...contract, functionName: 'totals', args }),
      rpc.readContract({ ...contract, functionName: 'promotersOf', args }),
    ]);
    const members = [];
    for (const who of roster) {
      const pair = [cid, who] as const;
      const [rate, pending, paidTo] = await Promise.all([
        rpc.readContract({ ...contract, functionName: 'rateOf', args: pair }),
        rpc.readContract({ ...contract, functionName: 'pendingReferralsOf', args: pair }),
        rpc.readContract({ ...contract, functionName: 'paidTo', args: pair }),
      ]);
      members.push({ address: who, rate, pending, paidTo });
    }
    states.push({ id, organizer, verifier, epoch: String(epoch), budget, funded, paid, members });
  }
  check((await rpc.getBlock({ blockNumber })).hash === block.hash, 'snapshot block changed during verification');
  return {
    context,
    block: Number(blockNumber),
    blockHash: block.hash,
    rows: rows.filter((r) => ids.has(r.id)),
    states,
  };
}
