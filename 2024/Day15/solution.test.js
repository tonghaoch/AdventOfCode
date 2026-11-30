import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('narrow boxes move as a chain until the leading box hits a wall', () => {
  const input = `#######
#@OO..#
#######

>>
>>`;
  assert.equal(solve(input, 1), '209');
});

test('a rejected narrow push does not advance the robot', () => {
  const input = `######
#....#
#..O.#
#..@O#
######

>^`;
  assert.equal(solve(input, 1), '407');
});

function forkInput(ceiling) {
  return ['#######', ceiling, '#.OO..#', '#@O...#', '#.....#', '#######', '', '>>v>^'].join('\n');
}

test('an offset wide box lifts both boxes above it', () => {
  assert.equal(solve(forkInput('#.....#'), 2), '415');
});

test('a wall above just one branch cancels the entire lift', () => {
  assert.equal(solve(forkInput('#..#..#'), 2), '715');
});

test('contact with the right half pushes a wide box left by one cell', () => {
  const input = `######
#..O@#
######

<`;
  assert.equal(solve(input, 2), '105');
});
