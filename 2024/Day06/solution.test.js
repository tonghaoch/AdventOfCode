import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('an immediate exit counts the start but allows no obstruction there', () => {
  assert.equal(solve('^', 1), 1);
  assert.equal(solve('^', 2), 0);
});

test('every obstruction down a one-ended corridor traps the guard', () => {
  const map = '#####\r\n#^...\r\n#####\r\n';
  assert.equal(solve(map, 1), 4);
  assert.equal(solve(map, 2), 3);
});

test('blocking at different distances can cause a loop or a side exit', () => {
  const map = '#.#\n#.#\n#^.\n###';
  assert.equal(solve(map, 1), 3);
  assert.equal(solve(map, 2), 1);
});

test('retracing a cell in a different direction does not end the patrol', () => {
  const map = '.#.\n..#\n.^.\n...';
  assert.equal(solve(map, 1), 3);
});
