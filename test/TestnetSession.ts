import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { decryptedInteger } from '../scripts/testnet-session.js';

void describe('BSC testnet decrypted values', () => {
  void it('accepts an euint32 referral count returned as a number', () => {
    assert.equal(decryptedInteger('pending A', 3), 3n);
    assert.equal(decryptedInteger('pending B', 0), 0n);
  });

  void it('preserves euint64 values above the safe number range', () => {
    assert.equal(decryptedInteger('budget', 2n ** 64n - 1n), 2n ** 64n - 1n);
  });

  void it('rejects missing, non-integer and unsafe values', () => {
    for (const value of [undefined, true, '0x1234', -1, -1n, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
      assert.throws(() => decryptedInteger('pending A', value), /pending A/);
    }
  });
});
