import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('three neighbors allow access but four diagonal neighbors block it', () => {
  assert.equal(solve('@@\r\n@@\r\n', 1), 4);
  const diagonals = '@.@\n.@.\n@.@';
  assert.equal(solve(diagonals, 1), 4);
  assert.equal(solve(diagonals, 2), 5);
});

test('removing corners exposes edges and then the center', () => {
  const square = '@@@\n@@@\n@@@';
  assert.equal(solve(square, 1), 4);
  assert.equal(solve(square, 2), 9);
});

test('a dense group survives removal of an attached roll', () => {
  const cluster = '.@@..\n@@@@@\n@@@@.\n.@@..';
  assert.equal(solve(cluster, 1), 1);
  assert.equal(solve(cluster, 2), 1);
});

test('an empty row has no removable rolls', () => {
  assert.equal(solve('....', 1), 0);
  assert.equal(solve('....', 2), 0);
});