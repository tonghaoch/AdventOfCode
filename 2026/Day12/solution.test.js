import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('the final star is not represented by a fabricated solver answer', () => {
  assert.throws(() => solve('', 2), /final-star completion step/);
  assert.throws(() => solve('Room "T":\nT\n\n.', 2), /final-star completion step/);
  assert.throws(() => solve('', 3), /Unsupported part/);
});

test('straight horizontal corridor scales across all ten recursive levels', () => {
  const input = [
    'Room "B":',
    'BBB',
    'BBB',
    'BBB',
    '',
    '###',
    '###',
    '###',
    '',
    'Room "T":',
    'BBB',
    'TTT',
    'BBB',
    '',
    '###',
    '...',
    '###',
  ].join('\n');
  // Width is 3^10 = 59049 with a single interior horizontal corridor: 59048 steps.
  assert.equal(solve(input, 1), 3 ** 10 - 1);
});

test('disconnected base tiles leave the right edge unreachable', () => {
  const input = [
    'Room "T":',
    'TT',
    'TT',
    '',
    '.#',
    '#.',
  ].join('\n');
  assert.equal(solve(input, 1), -1);
});

test('multi-room layout forces a vertical detour across recursive quadrants', () => {
  const input = [
    'Room "B":',
    'BBB',
    'BBB',
    'BBB',
    '',
    '###',
    '###',
    '###',
    '',
    'Room "A":',
    'BAB',
    'AAA',
    'BAB',
    '',
    '#.#',
    '...',
    '#.#',
    '',
    'Room "T":',
    'AAB',
    'BAB',
    'BAA',
    '',
    '#.#',
    '...',
    '#.#',
  ].join('\n');
  // Each quadrant A has side S = 3^9 = 19683 with one centered corridor on each side.
  // Path from (0, mid) to (3S - 1, 2S + mid) has Manhattan length (3S - 1) + 2S = 5S - 1.
  assert.equal(solve(input, 1), 5 * (3 ** 9) - 1);
});

test('single-side U-turn ports are preserved across tile seams', () => {
  const input = [
    'Room "L":',
    'L',
    '',
    '...',
    '###',
    '##.',
    '',
    'Room "U":',
    'U',
    '',
    '..#',
    '#.#',
    '..#',
    '',
    'Room "D":',
    'D',
    '',
    '##.',
    '##.',
    '###',
    '',
    'Room "E":',
    'E',
    '',
    '###',
    '...',
    '###',
    '',
    'Room "T":',
    'LU',
    'DE',
    '',
    '..',
    '..',
  ].join('\n');
  // L -> U (U-turn on U's left side only) -> L -> D -> E takes 13 steps.
  assert.equal(solve(input, 1), 13);
});
