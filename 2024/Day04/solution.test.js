import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('one starting letter supports all eight directions', () => {
  const grid = ['S..S..S', '.A.A.A.', '..MMM..', 'SAMXMAS', '..MMM..', '.A.A.A.', 'S..S..S'].join('\r\n');
  assert.equal(solve(grid, 1), 8);
});

test('two opposite words can share their last letter', () => {
  assert.equal(solve('XMASAMX\n', 1), 2);
});

test('a word cannot wrap across a row boundary', () => {
  assert.equal(solve('QQXM\nASQQ', 1), 0);
});

test('two crosses can share corners', () => {
  assert.equal(solve('MQSQM\r\nQAQAQ\r\nMQSQM\r\n', 2), 2);
});

test('both diagonals may read in the same vertical direction', () => {
  assert.equal(solve('SQS\nQAQ\nMQM', 2), 1);
  assert.equal(solve('MQM\nQAQ\nSQS', 2), 1);
});

test('two of each corner letter are not sufficient if opposite corners match', () => {
  assert.equal(solve('MQS\nQAQ\nSQM', 2), 0);
});

test('a single diagonal is not a cross', () => {
  assert.equal(solve('MQQ\nQAQ\nQQS', 2), 0);
});
