import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('a solid four-by-four patch adds six tilted squares', () => {
  const grid = Array(4).fill('####').join('\r\n');
  assert.equal(solve(grid, 1), 14n);
  assert.equal(solve(grid, 2), 20n);
});

test('an isolated steeply tilted square needs all four corners', () => {
  const grid = '..#.\n#...\n...#\n.#..';
  assert.equal(solve(grid, 1), 0n);
  assert.equal(solve(grid, 2), 1n);
  assert.equal(solve(grid.replace('#', '.'), 2), 0n);
});

test('both aligned edges and diamonds cross word boundaries', () => {
  const grid = Array(3).fill('#'.repeat(34)).join('\n');
  assert.equal(solve(grid, 1), 98n);
  assert.equal(solve(grid, 2), 130n);
});

test('an edge can span exactly one word', () => {
  const edge = '.#' + '.'.repeat(31) + '#';
  const grid = [edge, ...Array(31).fill('.'.repeat(edge.length)), edge].join('\n');
  assert.equal(solve(grid, 1), 1n);
  assert.equal(solve(grid, 2), 1n);
});