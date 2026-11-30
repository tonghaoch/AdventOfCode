import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('redundant internal edges consume the part one budget', () => {
  const row = (length, y) => Array.from({ length }, (_, x) => `${x},${y},0`);
  // The rows have 990, 6, 3, and 1 internal pairs, all shorter than the gaps.
  const boxes = [...row(45, 0), ...row(4, 100), ...row(3, 200), ...row(2, 300)];
  assert.equal(String(solve(boxes.join('\n'), 1)), '540');
});

test('the final merger can be followed by shorter edges in tree traversal order', () => {
  const boxes = [40, 2, 5, 6, 41].map(x => `${x},0,0`);
  assert.equal(String(solve(boxes.join('\n'), 2)), '240');
});

test('the closest bridge depends on all three coordinates', () => {
  const boxes = ['2,0,0', '3,0,20', '8,0,18', '9,10,0'];
  // The two circuits are {2,9} and {3,8} by X coordinate. The shortest bridge is 2 to 8.
  assert.equal(String(solve(boxes.join('\r\n'), 2)), '16');
});

test('large adjacent coordinates and their product stay exact', () => {
  const base = 10n ** 25n;
  const boxes = [base, base + 2n, base + 5n].map(x => `${x},0,0`);
  assert.equal(String(solve(boxes.join('\n'), 2)), String((base + 2n) * (base + 5n)));
});