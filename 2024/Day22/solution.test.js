import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('part one sums the final states even for seeds with identical low bits', () => {
  assert.equal(BigInt(solve('11\r\n16777227\r\n', 1)), 2n * 12794951n);
});

test('a constant zero state yields neither a secret sum nor sale revenue', () => {
  assert.equal(BigInt(solve('0', 1)), 0n);
  assert.equal(Number(solve('0', 2)), 0);
});

test('identical buyers can each sell at nine, but only once per buyer', () => {
  assert.equal(Number(solve('11', 2)), 9);
  assert.equal(Number(solve('11\n0\n11', 2)), 18);
});