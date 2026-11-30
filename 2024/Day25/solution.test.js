import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

const steppedLock = `#####
.####
..###
...##
....#
.....
.....`;
const exactKey = `.....
#....
##...
###..
####.
#####
#####`;
const tallerKey = `.....
#....
##...
###..
#####
#####
#####`;

test('an exact fill in every column fits', () => {
  assert.equal(solve([steppedLock, exactKey].join('\n\n'), 1), '1');
});

test('one extra cell in the last column prevents a fit', () => {
  assert.equal(solve([tallerKey, steppedLock].join('\n\n'), 1), '0');
});

test('counts each fitting pair across interleaved schematics', () => {
  const emptyLock = ['#####', ...Array(6).fill('.....')].join('\n');
  const input = [tallerKey, emptyLock, exactKey, steppedLock].join('\n\n').replaceAll('\n', '\r\n');
  assert.equal(solve(input, 1), '3');
});