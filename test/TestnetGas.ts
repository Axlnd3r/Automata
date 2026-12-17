import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseEther, parseGwei } from 'viem';

import { checkGasBudget, claimGas } from '../scripts/testnet-gas.js';

void describe('BSC testnet gas budget', () => {
  const price = parseGwei('0.1');
  const remaining = parseEther('0.001') - 2_212_914n * price;

  void it('allows the two-promoter run after deployment from 0.001 tBNB', () => {
    assert.equal(checkGasBudget('e2e', price, remaining, 0n), parseEther('0.000565'));
  });

  void it('stops the 20-promoter run before creating a campaign if gas is short', () => {
    assert.throws(() => checkGasBudget('hcu', price, remaining), /hcu.*short by/);
    assert.equal(checkGasBudget('hcu', price, parseEther('0.002')), parseEther('0.0014125'));
  });

  void it('checks the current price and credits existing promoter funds', () => {
    assert.throws(() => checkGasBudget('e2e', 2n * price, remaining, 0n), /e2e.*short by/);
    const available = parseEther('0.0005');
    assert.throws(() => checkGasBudget('e2e', price, available, 0n), /short by/);
    assert.doesNotThrow(() => checkGasBudget('e2e', price, available, parseEther('0.001')));
  });

  void it('funds only the missing claim gas with a 25 percent margin', () => {
    const cost = 1_085_300n * price;
    assert.deepEqual(claimGas(868_240n, price, 0n), { gas: 1_085_300n, gasPrice: price, topUp: cost });
    assert.equal(claimGas(868_240n, price, cost - 1n).topUp, 1n);
    assert.equal(claimGas(868_240n, price, cost).topUp, 0n);
    assert.equal(claimGas(868_240n, price, cost + 1n).topUp, 0n);
    assert.equal(claimGas(868_241n, price, 0n).gas, 1_085_302n);
  });

  void it('rejects an unusable RPC quote', () => {
    assert.throws(() => checkGasBudget('hcu', 0n, remaining), /gas price/);
    assert.throws(() => claimGas(0n, price, 0n), /gas estimate/);
    assert.throws(() => claimGas(868_240n, 0n, 0n), /gas price/);
  });
});
