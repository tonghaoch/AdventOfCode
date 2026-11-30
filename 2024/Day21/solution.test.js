import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('one row up and back through two directional keypads', () => {
  assert.equal(solve('3A', 1), String(3 * (12 + 16)));
});

test('leading zeroes require presses without increasing the multiplier', () => {
  assert.equal(solve('003A', 1), String(3 * (18 + 1 + 19 + 16)));
});

test('one row up and back through twenty-five directional keypads', () => {
  const upAndBack = 14752615084n + 20790420654n;
  assert.equal(solve('3A', 2), String(3n * upAndBack));
});

test('repeated activations cost one each even in the deep chain', () => {
  const singleLength = BigInt(solve('3A', 2)) / 3n;
  assert.equal(solve('333A\r\n3A\r\n', 2), String(333n * (singleLength + 2n) + 3n * singleLength));
});