import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('selects by frequency rather than ID size in both parts', () => {
  const input = '91\n4\n8\n2\n8\n4\n2\n8\n4\n8\n';
  assert.equal(solve(input, 1), 64n);
  assert.equal(solve(input, 2), 728n);
});

test('distinguishes adjacent large IDs and multiplies without rounding', () => {
  const input = ['9007199254740992', '2', '3', '9007199254740993', '2', '3', '9007199254740993', '9007199254740993'].join('\r\n');
  assert.equal(solve(input, 1), 54043195528445958n);
  assert.equal(solve(input, 2), 54043195528445952n);
});
