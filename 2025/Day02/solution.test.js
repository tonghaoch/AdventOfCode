import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('only part two accepts three copies of a two-digit block', () => {
  const input = '404039-404041';
  assert.equal(solve(input, 1), '0');
  assert.equal(solve(input, 2), '404040');
});

test('includes both boundaries and skips nonrepeating neighbors', () => {
  const input = '3434-3535,\n776-777';
  assert.equal(solve(input, 1), '6969');
  assert.equal(solve(input, 2), '7746');
});

test('counts a number with several block widths just once', () => {
  for (const part of [1, 2]) assert.equal(solve('888887-888889', part), '888888');
});

test('handles length changes without treating short blocks as zero-padded', () => {
  assert.equal(solve('97-103,2-8', 2), '99');
});

test('keeps large repeated halves exact in both parts', () => {
  const id = '987654321987654321';
  for (const part of [1, 2]) assert.equal(solve(`${id}-${id}`, part), id);
});