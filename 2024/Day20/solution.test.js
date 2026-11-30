import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

function hairpin(stepsToTurn) {
  const lane = '.'.repeat(stepsToTurn);
  return ['S' + lane, '#'.repeat(stepsToTurn) + '.', 'E' + lane].join('\n');
}

test('a saving of 98 is insufficient for either part', () => {
  for (const part of [1, 2]) assert.equal(solve(hairpin(49), part), 0);
});

test('a saving of exactly 100 qualifies in both parts', () => {
  for (const part of [1, 2]) assert.equal(solve(hairpin(50), part), 1);
});

test('longer cheats may cross between different columns', () => {
  // Only the first three columns on each lane are close enough to the start and finish.
  assert.equal(solve(hairpin(52), 1), 3);
  assert.equal(solve(hairpin(52), 2), 9);
});

test('includes duration 20 but excludes duration 21', () => {
  // The first 20 columns on each lane give 400 candidate pairs.
  // Only the two pairs with horizontal distance 19 exceed the duration limit.
  assert.equal(solve(hairpin(69), 2), 398);
});
