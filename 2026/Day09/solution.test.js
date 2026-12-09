import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('local deduction counts only the four forced corners of a two-row strip', () => {
  const board = '....\n....';
  // The middle tiles can form two separate squares or one rectangle.
  const corners = 5n + 7n * 3001n + 11n * 2n + 13n * 3002n;
  assert.equal(solve(board, 1), corners);
});

test('a single circuit must cross the middle of the strip in both rows', () => {
  const board = '....\n....';
  // The corners cost 60060; the four remaining traces must be horizontal.
  const middle = 3n * (1001n + 2001n + 1002n + 2002n);
  assert.equal(solve(board, 2), 60060n + middle);
});

test('known endpoints force two vertical repairs beside an obstructed column', () => {
  const board = '#F7\r\n#..\r\n#LJ\r\n';
  const top = 5n * 1001n + 7n * 2001n;
  const middle = 2n * (1002n + 2002n);
  const bottom = 11n * 1003n + 13n * 2003n;
  for (const part of [1, 2]) {
    assert.equal(solve(board, part), top + middle + bottom);
  }
});