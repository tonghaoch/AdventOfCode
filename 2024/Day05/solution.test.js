import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('validates nonadjacent pages without inferring constraints through missing pages', () => {
  const input = ['8|2', '2|5', '', '8,4,2,7,5', '2,4,8', '5,6,8'].join('\r\n');
  assert.equal(solve(input, 1), '8');
});

test('repairs only invalid updates using the rules local to each update', () => {
  const input = ['4|11', '11|6', '6|18', '18|2', '2|99', '99|4', '', '18,2,4,11,6', '6,4,11', '4,11,6,18,2'].join('\n');
  // The repaired updates have middle pages 6 and 11. The last update needs no repair.
  assert.equal(solve(input, 2), '17');
  assert.equal(solve(input, 1), '6');
});

test('leaves already valid updates out of the repair total', () => {
  assert.equal(solve('9|7\n\n9,5,7\n7', 2), '0');
});

test('preserves exact middle values in both totals', () => {
  const input = ['1|9007199254740993', '9007199254740993|3', '', '3,1,9007199254740993', '1,9007199254740993,3', '2'].join('\n');
  assert.equal(solve(input, 1), '9007199254740995');
  assert.equal(solve(input, 2), '9007199254740993');
});
