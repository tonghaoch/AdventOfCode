import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('part one counts embedded products regardless of controls', () => {
  assert.equal(solve("don't()scrapmul(007,6)mul(12,101)", 1), 1254n);
});

test('both parts skip malformed products without losing valid inner matches', () => {
  const input = 'mul(1000,2)mul(2,1000)mul(-3,2)mul(7, 2)mul(8,\n3)mul[9,1]mul(19,mul(9,8))';
  for (const part of [1, 2]) assert.equal(solve(input, part), 72n);
});

test('part two starts enabled and follows the latest control across lines', () => {
  const input = "mul(4,7)don't()don't()\nmul(9,9)redo()mul(3,5)don't()mul(1,8)";
  assert.equal(solve(input, 2), 43n);
});

test('malformed controls leave the current state unchanged', () => {
  const input = "don't( )mul(6,7)don't()do(\n)mul(8,3)";
  assert.equal(solve(input, 2), 42n);
});