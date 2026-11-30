import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('overlapping toggles cancel while an all-off machine costs nothing', () => {
  assert.equal(solve('[#.#] (0,1) (1,2) {0,0,0}\n[..] (0,1) {8,8}', 1), 2);
});

test('the last light need not fit a 32-bit mask', () => {
  const diagram = '.'.repeat(32) + '#';
  assert.equal(solve(`[${diagram}] (0,32) (0) {${Array(33).fill(0).join(',')}}`, 1), 2);
});

test('the cheapest matching parity can leave an impossible remainder', () => {
  assert.equal(solve('[...] (0,1) (1,2) (0,2) {1,1,2}', 2), 2);
});

test('combine repeated shared presses with individual presses across machines', () => {
  const machines = '[..] (0) (1) (0,1) {6,9}\r\n\r\n[##] (0,1) (1) {0,3}';
  assert.equal(solve(machines, 2), 12);
});

test('counter mode ignores lit indicators even at zero levels', () => {
  assert.equal(solve('[##] (0,1) {0,0}', 2), 0);
});

test('large counter levels remain exact', () => {
  assert.equal(String(solve('[.] (0) {9007199254740993}', 2)), '9007199254740993');
});