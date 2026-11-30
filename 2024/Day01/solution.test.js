import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('part one pairs by numeric rank rather than input row', () => {
  assert.equal(solve('12\t9\r\n2   20\r\n8 1\r\n', 1), 10n);
});

test('part one keeps repeated IDs when pairing', () => {
  assert.equal(solve('4 13\n4 5\n15 5', 1), 4n);
});

test('part one distinguishes adjacent large IDs', () => {
  assert.equal(solve('9007199254740993 9007199254740992', 1), 1n);
});

test('part two counts each right match for each left occurrence', () => {
  assert.equal(solve('7 2\n2 7\n7 7\n11 7', 2), 44n);
});

test('part two gives no credit for disjoint columns', () => {
  assert.equal(solve('6 8\n8 6', 2), 14n);
  assert.equal(solve('6 8\n6 8', 2), 0n);
});

test('part two matches large IDs exactly', () => {
  assert.equal(solve('9007199254740993 9007199254740993\n9007199254740992 4', 2), 9007199254740993n);
});