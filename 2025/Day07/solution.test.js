import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('unreachable splitters leave the original timeline intact', () => {
  const diagram = '.S..\n....\n^..^';
  assert.equal(solve(diagram, 1), 0);
  assert.equal(solve(diagram, 2), 1n);
});

test('a split leaves no beam in its original column', () => {
  const diagram = '..S.\n..^.\n....\n..^.';
  assert.equal(solve(diagram, 1), 1);
  assert.equal(solve(diagram, 2), 2n);
});

test('two histories reaching the same splitter each branch again', () => {
  const diagram = ['...S..', '...^..', '..^.^.', '......', '...^..'].join('\n');
  assert.equal(solve(diagram, 1), 4);
  assert.equal(solve(diagram, 2), 6n);
});

test('a timeline leaving the side remains in the total', () => {
  const diagram = 'S..\r\n^..\r\n.^.\r\n^..\r\n';
  assert.equal(solve(diagram, 1), 3);
  assert.equal(solve(diagram, 2), 4n);
});