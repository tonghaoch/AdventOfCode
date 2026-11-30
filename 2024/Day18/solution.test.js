import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('a pocket near the start forces a two-step detour', () => {
  assert.equal(solve('0,1\n2,0\n2,1\n2,2\n1,3', 1), 142);
});

test('the exit can close immediately after the part one cutoff', () => {
  const input = '35,35\n'.repeat(1022) + '69,70\n69,70\n70,69';
  assert.equal(solve(input, 1), 140);
  assert.equal(solve(input, 2), '70,69');
});

test('the final gap in a cross-grid wall is the first disconnection', () => {
  const wall = Array.from({ length: 71 }, (_, x) => `${x},9`);
  const gap = wall.splice(17, 1)[0];
  const input = [...wall, gap, '3,42', gap].join('\n');
  assert.equal(solve(input, 2), '17,9');
});

test('a blocked starting cell disconnects the grid on the first fall', () => {
  assert.equal(solve('0,0\n4,5', 2), '0,0');
});
