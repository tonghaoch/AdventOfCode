import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('a straight corridor includes both endpoints', () => {
  assert.equal(solve('S..E', 1), 3);
  assert.equal(solve('S..E', 2), 4);
});

test('turning around in place does not count extra tiles', () => {
  const maze = '######\n#E..S#\n######';
  assert.equal(solve(maze, 1), 2003);
  assert.equal(solve(maze, 2), 4);
});

test('equally good detours reach the end with opposite headings', () => {
  const maze = '#####\r\n#...#\r\n#S#E#\r\n#...#\r\n#####\r\n';
  assert.equal(solve(maze, 1), 3004);
  assert.equal(solve(maze, 2), 8);
});

test('optimal routes can merge before the end', () => {
  const maze = 'S..#\n...E';
  // The single southward step can be taken in any of the first three columns.
  assert.equal(solve(maze, 1), 2004);
  assert.equal(solve(maze, 2), 7);
});

test('a shorter zigzag loses to the route with fewer turns', () => {
  const maze = [
    '###########',
    '#S........#',
    '###.#####.#',
    '###...###.#',
    '#####..E..#',
    '###########'
  ].join('\n');
  assert.equal(solve(maze, 1), 2013);
  assert.equal(solve(maze, 2), 14);
});
