import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('part one counts repeated starting values after 25 blinks', () => {
  assert.equal(BigInt(solve('1\t0\n1', 1)), 78108n);
});

test('part two counts both starting zeros after 75 blinks', () => {
  assert.equal(BigInt(solve('0 0', 2)), 45876731413688n);
});

for (const part of [1, 2]) {
  test(`part ${part} normalizes split halves and retains equal children`, () => {
    // Both inputs yield two copies of 12 and two copies of 3 on the first blink.
    assert.equal(solve('1203 1203', part), solve('1212 33', part));
  });
}