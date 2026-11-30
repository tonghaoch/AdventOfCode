import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('part one can skip interior digits but cannot reorder them', () => {
  assert.equal(solve('5149', 1), '59');
  assert.equal(solve('392', 1), '92');
});

test('part one adds independent bank maxima across CRLF lines', () => {
  assert.equal(solve('48\r\n6325\r\n', 1), '113');
});

test('part two must leave enough digits after the first choice', () => {
  assert.equal(solve('314159' + '7'.repeat(10), 2), '597777777777');
});

test('part two keeps both leading nines and skips an interior digit', () => {
  assert.equal(solve('991' + '2'.repeat(10), 2), '992222222222');
});

test('part two adds a bank with an unused suffix and an exact-width bank', () => {
  const banks = ['8'.repeat(12) + '1', '1'.repeat(12)];
  assert.equal(solve(banks.join('\n'), 2), '999999999999');
});