import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('neither strict guard runs at equality', () => {
  const program = [
    'acc = acc + 9 if acc < 2026',
    'acc = 7000 - acc if acc > 2026',
  ].join('\n');
  assert.equal(solve(program, 1), '2026');
  // Before the reflection, 2026 and 4974 both lead to the target.
  // The addition admits 2017 and 2026 for the first value, and only 4974 for the second.
  assert.equal(solve(program, 2), '3');
});

test('two conditional steps merge four negative starting locations', () => {
  const program = [
    'acc = acc + 2030',
    'acc = 4051 - acc if acc < 2026',
    'acc = acc + -1 if acc > 2026',
  ].join('\n');
  assert.equal(solve(program, 1), '4055');
  // Starts -6 through -3 become 2024 through 2027 after the addition.
  // The reflection pairs them at 2026 and 2027; the last step merges both pairs.
  assert.equal(solve(program, 2), '4');
});

test('a conditional shift can leave the target unreachable', () => {
  const program = 'acc = acc + 1 if acc > 2025';
  assert.equal(solve(program, 1), '2027');
  assert.equal(solve(program, 2), '0');
});

test('an unconditional reflection retains integer precision', () => {
  const program = 'acc = 9007199254740993 - acc';
  assert.equal(solve(program, 1), '9007199254738967');
  assert.equal(solve(program, 2), '1');
});