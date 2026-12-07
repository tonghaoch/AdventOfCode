import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('each part selects its own point', () => {
  const input = 'BASE is at 9007199254740993,-4\nSHOVEL is +2,+3 from BASE\nX is between SHOVEL and BASE';
  assert.equal(solve(input, 1), '9007199254740995,-1');
  assert.equal(solve(input, 2), '9007199254740994,-2.5');
});

test('overlapping midpoint constraints determine a missing endpoint', () => {
  const input = ['M is between X and B', 'M is at 7,1', 'B is +4,-6 from X', 'OTHER is between LOST and STRAY'].join('\n');
  assert.equal(solve(input, 2), '5,4');
});

test('a cycle can have a unique solution', () => {
  const input = 'X is between EAST and BASE\nEAST is +8,-2 from X\nBASE is at 3,5';
  assert.equal(solve(input, 2), '11,3');
});