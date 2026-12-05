import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('part one counts shorter paths and duplicate results only once', () => {
  assert.equal(solve('[2] [*3] [2]', 1), '398');
});

test('octal digits become a decimal display', () => {
  assert.equal(solve('[8] [oct] [bksp]', 1), '1245');
});

test('part one keeps long displays exact', () => {
  const digits = '7654321';
  const expected = BigInt(digits) + BigInt(digits.repeat(2)) + BigInt(digits.repeat(3));
  assert.equal(solve(`[${digits}]`, 1), expected.toString());
});

test('part two follows the division chain from nine through four and two to one', () => {
  assert.equal(solve('[0->9] [/2]', 2), '16');
});

test('9999 fits but 10000 cannot become an intermediate display', () => {
  assert.equal(solve('[9999] [10000] [bksp]', 2), '11106');
});

test('replacement and backspace cycles reach exactly four nonzero runs of ones', () => {
  assert.equal(solve('[0->111] [1->11] [bksp]', 2), '1234');
});