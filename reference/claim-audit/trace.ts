import type { Address, Hex } from 'viem';

export interface Context {
  vault: Address;
  token: Address;
  executor: Address;
  runtime: Hex;
  chain: number;
}

export interface Operation {
  name: string;
  log: number;
  caller: Address;
  result: Hex;
  args: Record<string, string>;
}
export interface Row {
  id: string;
  kind: string;
  hash: Hex;
  block: number;
  position: number;
  sender: Address;
  target: Address;
  at: number;
  fields: Record<string, string>;
  ops: Operation[];
  transfers: { from: Address; to: Address; amount: Hex; log: number }[];
}
export interface Member {
  address: Address;
  rate: Hex;
  pending: Hex;
  paidTo: Hex;
}
export interface State {
  id: string;
  organizer: Address;
  verifier: Address;
  epoch: string;
  budget: Hex;
  paid: Hex;
  funded: Hex;
  members: Member[];
}
export interface Evidence {
  context: Context;
  block: number;
  blockHash: Hex;
  rows: Row[];
  states: State[];
}

export function check(ok: boolean, reason: string): asserts ok {
  if (!ok) throw new Error(reason);
}
export function word(s: string, label: string): Hex {
  check(/^0x[0-9a-f]{64}$/.test(s) && BigInt(s) !== 0n, label + ': missing or invalid public handle');
  return s as Hex;
}

export class Trace {
  cursor = 0;
  row: Row;
  context: Context;
  constructor(row: Row, context: Context) {
    this.row = row;
    this.context = context;
  }
  next(name: string, caller: Address, fields: Record<string, string>, label: string): Hex {
    const op = this.row.ops.at(this.cursor++);
    check(
      !!op && op.name === name && op.caller === caller,
      label + ' · expected ' + name + ' from the configured contract',
    );
    for (const [k, v] of Object.entries(fields))
      check(op.args[k] === v, label + ' · ' + name + '.' + k + ' does not match');
    return word(op.result, label);
  }
  zero(type = '5', address = this.context.vault): Hex {
    return this.next('TrivialEncrypt', address, { pt: '0', toType: type }, 'typed zero');
  }
  input(userAddress: Address, type: string, caller = this.context.vault): Hex {
    const inputHandle = word(this.row.ops[this.cursor]?.args.inputHandle, 'external input');
    const result = this.next('VerifyInput', caller, { userAddress, inputType: type, inputHandle }, 'input binding');
    check(inputHandle === result, 'external handle changed');
    return result;
  }
  cap(lhs: Hex, limit: bigint): Hex {
    const rhs = '0x' + limit.toString(16).padStart(64, '0');
    return this.next('FheMin', this.context.vault, { lhs, rhs, scalarByte: '0x01' }, 'input cap');
  }
  binary(name: string, lhs: Hex, rhs: Hex, label: string, caller = this.context.vault): Hex {
    return this.next(name, caller, { lhs, rhs, scalarByte: '0x00' }, label);
  }
  choose(control: Hex, ifTrue: Hex, ifFalse: Hex, label: string, caller = this.context.vault): Hex {
    return this.next('FheIfThenElse', caller, { control, ifTrue, ifFalse }, label);
  }
  // Token balances are opaque inputs. Follow the token's selection through the emitted amount.
  transfer(request: Hex, from: Address, to: Address, index: number, source?: Hex, destination?: Hex) {
    const { token } = this.context;
    const debit = source ?? word(this.row.ops[this.cursor]?.args.lhs, 'source balance');
    const enough = this.binary('FheGe', debit, request, 'token coverage', token);
    const subtraction = this.binary('FheSub', debit, request, 'token debit', token);
    const afterDebit = this.choose(enough, subtraction, debit, 'token balance selection', token);
    const sent = this.choose(enough, request, this.zero('5', token), 'token amount selection', token);
    const credit =
      destination ??
      (this.row.ops[this.cursor]?.name === 'TrivialEncrypt'
        ? this.zero('5', token)
        : word(this.row.ops[this.cursor]?.args.lhs, 'destination balance'));
    const afterCredit = this.binary('FheAdd', credit, sent, 'token credit', token);
    const transfer = this.row.transfers.at(index);
    check(
      !!transfer && transfer.from === from && transfer.to === to && transfer.amount === sent,
      'ERC-7984 transfer does not match the selected amount or participants',
    );
    const next = this.row.ops.at(this.cursor);
    check(
      transfer.log > this.row.ops[this.cursor - 1].log && (!next || transfer.log < next.log),
      'ERC-7984 transfer is out of order',
    );
    return { sent, afterDebit, afterCredit };
  }
  finish() {
    check(this.cursor === this.row.ops.length, 'unexpected executor operation');
  }
}
