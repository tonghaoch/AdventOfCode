import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('part one follows the given order across a wrap', () => {
  assert.equal(solve('vyog\n', 1), '15');
});

test('part one counts a full cycle for each red instruction from red', () => {
  assert.equal(solve('rrb', 1), '16');
});

test('part two chooses red first and exhausts each chosen color', () => {
  // The moves have lengths 6, 5, 4, 6, 4, and 6.
  assert.equal(solve('ogrvgo\n', 2), '31');
});

test('part two skips missing colors even when red is absent', () => {
  // Blue is four steps from red, yellow four from blue, and orange five from yellow.
  assert.equal(solve('oby', 2), '13');
});

test('part two distinguishes the first arrival from later repeats', () => {
  assert.equal(solve('ggg', 2), '15');
});