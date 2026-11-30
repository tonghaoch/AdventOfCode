import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('distinguishes peaks from routes in a two-row climb', () => {
  const map = '0123456789\n1234567899';
  assert.equal(solve(map, 1), 2);
  // Stay on the top row, or descend to the bottom row in columns 0 through 8.
  assert.equal(solve(map, 2), 10);
});

test('credits both starts when they share the same trail suffix', () => {
  const map = '0000000000\r\n0123456789\r\n';
  assert.equal(solve(map, 1), 2);
  assert.equal(solve(map, 2), 2);
});

test('rejects a diagonal step and a skipped height', () => {
  for (const map of ['0123456780\n0000000009', '012346789']) {
    assert.equal(solve(map, 1), 0);
    assert.equal(solve(map, 2), 0);
  }
});