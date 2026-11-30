import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('evaluates from the left and enables concatenation only in part two', () => {
  const input = '25: 2 3 5\n17: 2 3 5\n235: 2 3 5';
  assert.equal(solve(input, 1), '25');
  assert.equal(solve(input, 2), '260');
});

test('appends a two-digit operand to a sum before multiplying', () => {
  assert.equal(solve('1648: 3 5 24 2\n1646: 3 5 24 2', 2), '1648');
});

test('zero can reset a prefix or append one digit', () => {
  const input = '7: 9 8 0 7\n60: 3 2 0';
  assert.equal(solve(input, 1), '7');
  assert.equal(solve(input, 2), '67');
});

test('counts matching lines rather than matching expressions', () => {
  assert.equal(solve('4: 2 2\r\n\r\n4: 4\r\n5: 4', 2), '8');
});

test('distinguishes adjacent large targets when checking a suffix', () => {
  const input = '9007199254740993: 900719925474099 3\n9007199254740992: 900719925474099 3';
  assert.equal(solve(input, 2), '9007199254740993');
});
