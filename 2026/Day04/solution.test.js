import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('only the single-barcode mode continues a cycle across line breaks', () => {
  const input = 'gyg\r\nygyg\r\n';
  assert.equal(solve(input, 1), 4);
  assert.equal(solve(input, 2), 2);
});

test('a conflict two cycles apart still rules out the period', () => {
  assert.equal(solve('v?\n??r', 2), 3);
});

test('unknown slots are free but each nonempty barcode needs an instruction', () => {
  assert.equal(solve('??\n?\n', 1), 2);
  assert.equal(solve('??\n?\n', 2), 1);
});

test('all six colors remain distinguishable in either order', () => {
  assert.equal(solve('vbg\nyor', 2), 6);
  assert.equal(solve('roy\ngbv', 2), 6);
});

test('many conflicting pairs at one distance do not affect neighboring distances', () => {
  assert.equal(solve('ry'.repeat(32) + '\nr', 2), 2);
});