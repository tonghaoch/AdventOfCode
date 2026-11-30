import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('part one accepts either direction but never skips a level', () => {
  assert.equal(solve('20 21 24\n18 15 13 12\n30 32 31\n12 12 14\n11 13 17', 1), 2);
});

test('both parts ignore blank lines and compare large levels exactly', () => {
  const input = '\r\n 42 \r\n9007199254740992\t9007199254740993 9007199254740996\r\n';
  for (const part of [1, 2]) assert.equal(solve(input, part), 2);
});

test('a repair can require either endpoint of the first invalid step', () => {
  assert.equal(solve('10 13 11 12', 2), 1);
  assert.equal(solve('24 22 17 20 18', 2), 1);
});

test('allows removal at the start or end and handles repeated levels', () => {
  for (const report of ['19 24 22 20', '6 8 11 5', '14 16 16 19', '25 25']) {
    assert.equal(solve(report, 2), 1, report);
  }
});

test('rejects a gap that cannot be bridged and reports needing two removals', () => {
  for (const report of ['10 12 16 18', '20 22 22 24 24', '9 9 9']) {
    assert.equal(solve(report, 2), 0, report);
  }
});