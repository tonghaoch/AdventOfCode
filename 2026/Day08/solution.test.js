import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

function parameters(seed, start, length) {
  return `Seed: ${seed}\nPassword start: ${start}\nPassword length: ${length}`;
}

test('part one reads a one-based range ending at the last seed letter', () => {
  assert.equal(solve(parameters('maple', 2, 4), 1), 'aple');
});

test('part one crosses from the seed into three reversed blocks', () => {
  // After mint, the first three blocks are m, ni, and mtn.
  assert.equal(solve(parameters('mint', 4, 7), 1), 'tmnimtn');
});

test('part two shifts the start before tracing each letter', () => {
  // At the shifted start, three backward steps give positions 160, 159, 158.
  // These trace to seed positions 4, 4, 1 respectively.
  assert.equal(solve(parameters('mint', 1, 3), 2), 'ttm');
});