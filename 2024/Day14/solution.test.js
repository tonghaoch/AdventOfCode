import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('wrapped motion, multiplicity, and center lines affect the safety factor', () => {
  const input = [
    'p=1,1 v=2,1', 'p=1,1 v=2,1',
    'p=98,99 v=-2,-2', 'p=1,2 v=0,1', 'p=1,1 v=0,0',
    'p=50,20 v=0,0', 'p=90,51 v=0,0'
  ].join('\n');
  assert.equal(solve(input, 1), '2');
});

test('a moving tile wraps on both axes to complete a small tree', () => {
  const fixed = [
    [20, 18],
    [19, 19], [20, 19], [21, 19],
    [18, 20], [19, 20], [21, 20], [22, 20],
    [20, 21]
  ];
  const lines = fixed.map(([x, y]) => `p=${x},${y} v=0,0`);
  // At time two the moving robot fills (20, 20), joining all four neighbors.
  lines.push('p=99,101 v=11,11');
  assert.equal(solve(lines.join('\n'), 2), 2);
});

test('an already formed stationary picture is found at time zero', () => {
  assert.equal(solve('p=8,8 v=0,0\np=8,9 v=0,0', 2), 0);
});
