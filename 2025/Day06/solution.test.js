import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

const sheet = [' 12   4', '  3   56', ' +    *'].join('\r\n');

test('Part one reads horizontal operands despite uneven padding', () => {
  assert.equal(solve(sheet, 1), 239n);
});

test('Part two reads vertical operands even at a ragged right edge', () => {
  // The sum is 23 + 1 and the product is 6 * 45.
  assert.equal(solve(sheet, 2), 294n);
});

test('A zero column is an operand, not a separator', () => {
  assert.equal(solve('70  2\n 0  1\n*   +\n', 2), 21n);
});

test('A product of nine vertical operands retains integer precision', () => {
  assert.equal(solve('999999999\n999999999\n*', 2), 99n ** 9n);
});