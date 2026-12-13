import test from 'node:test';
import assert from 'node:assert/strict';
import { summarize } from '../experiments/benchmark.js';
import { DEFAULT_MODEL, DEFAULT_PROVIDER, DEFAULT_THINKING, PART2_THINKING, thinkingForTask } from '../settings.js';

test('project pins requested model and per-part reasoning effort', () => {
  assert.equal(DEFAULT_PROVIDER, 'github-copilot');
  assert.equal(DEFAULT_MODEL, 'gpt-6.2-astra');
  assert.equal(DEFAULT_THINKING, 'medium');
  assert.equal(PART2_THINKING, 'high');
  assert.equal(thinkingForTask({ mode: 'solve', part: 1 }), 'medium');
  assert.equal(thinkingForTask({ mode: 'solve', part: 2 }), 'high');
  assert.equal(thinkingForTask({ mode: 'finalize', parts: 2 }), 'medium');
});
test('benchmark retains errors and incomplete attempts in denominator', () => {
  const summary = summarize([{ status: 'correct' }, { status: 'wrong_answer' }, { status: 'error' }, { status: 'incomplete' }]);
  assert.equal(summary.n, 4);
  assert.equal(summary.correct, 1);
  assert.equal(summary.accuracy, 0.25);
});
test('small perfect pilot does not imply a precise population rate', () => {
  const summary = summarize(Array.from({ length: 6 }, () => ({ status: 'correct' })));
  assert.equal(summary.accuracy, 1);
  assert.ok(summary.descriptiveWilson95[0] < 0.62);
  assert.deepEqual(summarize([]), { n: 0, correct: 0 });
});
