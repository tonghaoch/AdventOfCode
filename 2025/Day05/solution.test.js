import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('part two sums disjoint coverage despite nesting, duplicates, and shared endpoints', () => {
  const input = '22-25\n4-7\n24-27\n21-21\n5-6\n4-7\n27-29\n33-33\n\n100\n101';
  // The covered blocks are 4 through 7, 21 through 29, and 33 alone.
  assert.equal(solve(input, 2), 4n + 9n + 1n);
});

test('part two keeps an inclusive length beyond the safe integer limit exact', () => {
  assert.equal(solve('2-9007199254740994\n', 2), 9007199254740993n);
});

test('part one includes both endpoints and counts an entry in an overlap only once', () => {
  const input = '40-43\n8-12\n6-10\n7-8\n\n5\n6\n8\n12\n13\n39\n40\n43\n44';
  assert.equal(solve(input, 1), 5);
});

test('part one distinguishes neighboring large IDs in a singleton range', () => {
  const input = '9007199254740993-9007199254740993\r\n\r\n9007199254740992\r\n9007199254740993\r\n9007199254740994\r\n';
  assert.equal(solve(input, 1), 1);
});
