import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('overlapping patterns give multiple arrangements but only one feasible design per line', () => {
  const input = 'w, ww\r\n\r\nwwww\r\nwww\r\nwwwg\r\n';
  assert.equal(solve(input, 1), 2);
  assert.equal(solve(input, 2), 5n + 3n);
});

test('a shorter first pattern can succeed where a longer match leads to a dead end', () => {
  const input = 'rg, r, gu\n\nrgu';
  assert.equal(solve(input, 1), 1);
  assert.equal(solve(input, 2), 1n);
});

test('a pattern can repeat but cannot be reversed or partially matched', () => {
  const input = 'bu\n\nbububu\nub\nbub\nu';
  assert.equal(solve(input, 1), 1);
  assert.equal(solve(input, 2), 1n);
});

test('independent choices sum exactly beyond the safe integer range', () => {
  const input = 'r, g, rg\n\n' + 'rg'.repeat(60) + '\nr';
  assert.equal(solve(input, 2), 2n ** 60n + 1n);
});
