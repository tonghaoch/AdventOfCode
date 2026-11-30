import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('the final star is not represented by a fabricated solver answer', () => {
  assert.throws(() => solve('', 2), /final-star completion step/);
  assert.throws(() => solve('0:\n##\n\n1x2: 1', 2), /final-star completion step/);
  assert.throws(() => solve('', 3), /Unsupported part/);
});

test('enough area does not guarantee room for two squares', () => {
  const shapes = '0:\n##\n##\n\n';
  assert.equal(solve(shapes + '3x3: 2', 1), 0);
  assert.equal(solve(shapes + '2x4: 2', 1), 1);
});

test('a reflected zigzag fills an enclosed gap', () => {
  const input = '0:\n#####\n#..##\n##..#\n#####\n\n1:\n.##\n##.\n\n5x4: 1 1';
  assert.equal(solve(input, 1), 1);
});

test('rotation, unused types, and an empty request', () => {
  const input = '0:\n####\n\n1:\n##\n##\n\n1x4: 1 0\n2x2: 1 0\n1x1: 0 0\n2x2: 0 2';
  assert.equal(solve(input, 1), 2);
});
