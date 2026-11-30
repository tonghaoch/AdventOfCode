import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('part one projects by the full pair spacing on both sides', () => {
  assert.equal(solve('b.Q.Q..', 1), 2);
});

test('part one merges projections from different frequencies', () => {
  assert.equal(solve('AA.BB', 1), 1);
});

test('part two follows a reduced diagonal step between and beyond the antennas', () => {
  const grid = ['.........', '......T..', '.........', '..T......', '.........'].join('\r\n');
  assert.equal(solve(grid, 2), 5);
  assert.equal(solve(grid, 1), 0);
});

test('horizontal and vertical lines share one occupied intersection', () => {
  const grid = ['..B..', 'A.c.A', '..B..'].join('\n');
  assert.equal(solve(grid, 2), 7);
});

test('single antennas cannot form a line with a different frequency', () => {
  assert.equal(solve('1.a.A\n', 2), 0);
});