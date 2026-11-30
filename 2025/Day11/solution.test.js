import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('part one counts distinct prefixes after a merge', () => {
  assert.equal(solve('hub: out\nside: hub out\nyou: side hub', 1), '3');
});

test('part one ignores incoming edges from unreachable devices', () => {
  assert.equal(solve('source: you relay out\nyou: relay idle\nrelay: out', 1), '1');
});

test('part two keeps checkpoint histories separate at a merge', () => {
  const input = 'svr: dac join\ndac: join detour out\ndetour: join\njoin: fft out\nfft: out tail\ntail: out';
  // Two prefixes through dac reach join, each with two finishes through fft.
  assert.equal(solve(input, 2), '4');
});

test('part two also accepts fft before dac', () => {
  assert.equal(solve('svr: fft dac\nfft: dac out\ndac: out', 2), '1');
});

test('checkpoints on different paths do not qualify', () => {
  assert.equal(solve('svr: fft dac\nfft: out\ndac: out', 2), '0');
});
