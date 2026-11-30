import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('a solid rectangle has ten boundary edges but four sides', () => {
  const garden = 'HHH\r\nHHH\r\n';
  assert.equal(solve(garden, 1), 6n * 10n);
  assert.equal(solve(garden, 2), 6n * 4n);
});

test('diagonal contact does not join regions', () => {
  const garden = 'PQ\nQP';
  assert.equal(solve(garden, 1), 16n);
  assert.equal(solve(garden, 2), 16n);
});

test('a straight inner side can border two different plants', () => {
  const garden = 'MMMM\nMNOM\nMMMM';
  assert.equal(solve(garden, 1), 10n * (14n + 6n) + 8n);
  assert.equal(solve(garden, 2), 10n * (4n + 4n) + 8n);
});

test('two holes meeting at a corner each contribute four inner sides', () => {
  const garden = 'SSSS\nSTSS\nSSTS\nSSSS';
  assert.equal(solve(garden, 2), 14n * (4n + 8n) + 2n * 4n);
});