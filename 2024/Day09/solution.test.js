import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('only block compaction can split a file across short gaps', () => {
  assert.equal(solve('21213', 1), 33n);
  assert.equal(solve('21213', 2), 49n);
});

test('whole files use the earliest fit and reuse its remaining space', () => {
  // File 2 takes positions 1 and 2 rather than the later exact fit. File 1 takes position 3.
  assert.equal(solve('14122', 2), 9n);
});

test('a gap skipped by a larger file can still receive a smaller file', () => {
  assert.equal(solve('11132', 2), 15n);
});

test('gaps across an empty file combine without renumbering later files', () => {
  assert.equal(solve('12023\n', 2), 12n);
});

test('trailing free space cannot move a file to the right', () => {
  assert.equal(solve('2034', 1), 9n);
  assert.equal(solve('2034', 2), 9n);
});

test('a disk containing only free space has zero checksum', () => {
  assert.equal(solve('040', 1), 0n);
  assert.equal(solve('040', 2), 0n);
});