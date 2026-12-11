import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

const separateRooms = [
  '##########',
  '#@S.#@..S.',
  '##########',
].join('\n');

const sharedCorridor = [
  '#######',
  '#@.@SS#',
  '#######',
].join('\n');

test('a broadcast can move a robot off its shelter', () => {
  assert.equal(solve(separateRooms, 1), 4n); // One step plus three steps.
  // Four rights align both robots at their room ends; one left parks both.
  // Three rights alone overshoot the first shelter. A spare fourth command
  // cannot correct that overshoot without moving the second robot off target.
  assert.equal(solve(separateRooms, 2), 5n);
});

test('robots share a corridor without stacking at its end', () => {
  // The robots advance five cells in total. With broadcasts the rear robot
  // needs three rights, and the front robot hits the wall after two.
  assert.equal(solve(sharedCorridor, 1), 5n);
  assert.equal(solve(sharedCorridor, 2), 3n);
});

test('blank-line-separated regions contribute independent factors', () => {
  const input = [separateRooms, sharedCorridor].join('\n\n').replaceAll('\n', '\r\n');
  assert.equal(solve(input, 1), 20n);
  assert.equal(solve(input, 2), 15n);
});