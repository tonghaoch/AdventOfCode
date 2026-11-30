import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('a smaller maximal clique shares an edge with the largest clique', () => {
  const input = ['em-bd', 'aa-bd', 'cf-bd', 'em-cf', 'aa-cf', 'da-em', 'cf-da', 'da-bd', 'bd-em'].join('\r\n');
  assert.equal(solve(input, 2), 'bd,cf,da,em');
});

test('a triangle beats a disconnected star with a higher degree center', () => {
  const input = ['ab-ac', 'ab-ad', 'ab-ae', 'ab-af', 'tw-qb', 'qb-rs', 'rs-tw'].join('\n');
  assert.equal(solve(input, 2), 'qb,rs,tw');
});

test('only three triangles of a four-computer clique contain its single matching name', () => {
  const input = ['aa-bb', 'cc-aa', 'bb-cc', 'tz-aa', 'bb-tz', 'tz-cc'].join('\n');
  assert.equal(solve(input, 1), '3');
});

test('reversed edges and multiple matching names still yield one triangle', () => {
  const input = ['tu-tv', 'tw-tv', 'tu-tw', 'tv-tu', 'tw-tv'].join('\n');
  assert.equal(solve(input, 1), '1');
});