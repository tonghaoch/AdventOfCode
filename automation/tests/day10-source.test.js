import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { extractPartTwo, normalizeStatement, sourceHash } from '../experiments/complete-day10.js';
import { selectParts } from '../experiments/evaluate-2025.js';
import { hash } from '../experiments/dataset-2025.js';

test('normalization ignores markup without changing words and numbers', () => {
  assert.equal(normalizeStatement('# Synthetic test\n```txt\n[1,2]\n```'), normalizeStatement('Synthetic test [1,2]'));
  assert.notEqual(normalizeStatement('Target 12'), normalizeStatement('Target 21'));
});
test('single-part protocol excludes previously tested Part 1', () => {
  assert.deepEqual(selectParts({ pilotParts: [2] }, 10), [2]);
  assert.deepEqual(selectParts({}, 10), [1, 2]);
  assert.deepEqual(selectParts({}, 12), [1]);
  assert.throws(() => selectParts({ pilotParts: [2] }, 12));
  assert.throws(() => selectParts({ pilotParts: [2, 2] }, 10));
  assert.throws(() => selectParts({ pilotParts: [3] }, 10));
});
test('source boundary check rejects absent and duplicate sections', () => {
  assert.throws(() => extractPartTwo('shortened summary', '<article>x</article>'), /boundary/);
  assert.throws(() => extractPartTwo('--- Part Two ------ Part Two ---', '<article>x</article>'), /boundary/);
});
test('cached reviewed source matches official Part 1 and excludes trailing commentary', async t => {
  let source, official;
  try {
    source = await readFile(new URL('../../.aoc/staging/day10/source.md', import.meta.url), 'utf8');
    official = await readFile(new URL('../../.aoc/datasets/2025-v2/10/part1.txt', import.meta.url), 'utf8');
  } catch (e) { if (e.code === 'ENOENT') return t.skip('Private source cache not installed; no network in tests'); throw e; }
  assert.equal(hash(source), sourceHash);
  const statement = extractPartTwo(source, official);
  assert.ok(statement.length > 2000);
  assert.throws(() => extractPartTwo(source + '\nMy solution: SECRET', official), /trailing/);
  assert.throws(() => extractPartTwo(source, '<article>Different official text</article>'), /differs/);
});
