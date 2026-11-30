import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('a notch rules out the bounding rectangle despite its four red corners', () => {
  const input = '0,0\n6,0\n6,4\n4,4\n4,1\n2,1\n2,4\n0,4';
  assert.equal(solve(input, 1), 35n);
  assert.equal(solve(input, 2), 15n);
  assert.equal(solve(input.split('\n').reverse().join('\n'), 2), 15n);
});

test('a notch between adjacent columns contains no excluded tile', () => {
  const input = '0,0\n6,0\n6,4\n3,4\n3,1\n2,1\n2,4\n0,4';
  assert.equal(solve(input, 2), 35n);
});

test('area uses original tile spans rather than compressed indices', () => {
  const input = '9007199254740992,0\n9007199254740993,0\n9007199254740993,5000000000000000\n9007199254740992,5000000000000000';
  assert.equal(solve(input, 1), 10000000000000002n);
  assert.equal(solve(input, 2), 10000000000000002n);
});

test('a single row has unit height', () => {
  assert.equal(solve('8,6\n4,6\n2,6', 1), 7n);
});