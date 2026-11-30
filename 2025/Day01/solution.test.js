import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('endpoints differ from clicks during complete laps and partial turns', () => {
  const input = 'R76\nL26\nL200\nR101\nL1';
  // Endpoints: 26, 0, 0, 1, 0. Zero clicks per turn: 1, 1, 2, 1, 1.
  assert.equal(solve(input, 1), 3);
  assert.equal(solve(input, 2), 6n);
});

test('leftward crossing and departures from zero', () => {
  const input = 'R24\r\nL176\r\nR2\r\nL99\r\nR99\r\n';
  assert.equal(solve(input, 1), 2);
  assert.equal(solve(input, 2), 4n);
});

test('staying at zero has an endpoint but no click', () => {
  assert.equal(solve('L50\nR0', 1), 2);
  assert.equal(solve('L50\nR0', 2), 1n);
});

test('lap count stays exact above the safe integer limit', () => {
  const laps = 2n ** 54n;
  const input = `L${laps}50`;
  assert.equal(solve(input, 2), laps + 1n);
  assert.equal(solve(input, 1), 1);
});