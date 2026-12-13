import test from 'node:test';
import assert from 'node:assert/strict';
import { extractStatement, extractAnswer } from '../experiments/dataset-2025.js';
import { makeTask, summarizeArm } from '../experiments/evaluate-2025.js';
import { createSelfTestTool } from '../experiments/selftest-tool.js';
import { readFile } from 'node:fs/promises';

test('whole-day split is disjoint and complete; pilot excludes holdout', async () => {
  const p = JSON.parse(await readFile(new URL('../../benchmarks/2025-protocol.json', import.meta.url), 'utf8'));
  assert.equal(new Set([...p.developmentDays, ...p.holdoutDays]).size, 12);
  assert.equal(p.developmentDays.length + p.holdoutDays.length, 12);
  assert.ok(p.pilotDays.every(d => p.developmentDays.includes(d)));
});
test('mirror extraction never includes solution sections', () => {
  const text = `## Part 1\n### Problem\n${'Task data. '.repeat(20)}\n### Solution\nSECRET_1\n## Part 2\n### Problem\n${'Other task. '.repeat(20)}\n### Solution\nSECRET_2`;
  assert.ok(!extractStatement(text, 1).includes('SECRET'));
  assert.ok(!extractStatement(text, 2).includes('SECRET'));
  assert.throws(() => extractStatement('## Part 1\n### Problem\npartial', 1));
  assert.equal(extractAnswer('test_part_two!(real_input => 1_234);', 2), '1234');
  assert.throws(() => extractAnswer('test_part_two!(sample_input => 123);', 2));
});
test('worker task allowlist rejects holdout, blocked data and strips gold', () => {
  const item = { day: 1, part: 2, ready: true, split: 'development', expected: 'SECRET', referenceUrl: 'SECRET', input: 'SECRET' };
  const task = makeTask(item, ['public1', 'public2'], 'selftest');
  assert.ok(!JSON.stringify(task).includes('SECRET'));
  assert.throws(() => makeTask({ ...item, split: 'holdout' }, [], 'single'), /Holdout/);
  assert.throws(() => makeTask({ ...item, ready: false }, [], 'single'), /not approved/);
});
test('blocked data is distinct from model failure', () => {
  assert.deepEqual(summarizeArm([{ status: 'correct' }, { status: 'error' }, { status: 'blocked_data' }]), {
    scheduled: 3, attempted: 2, correct: 1, blocked: 1, budgetSkipped: 0, statusCounts: { correct: 1, error: 1, blocked_data: 1 },
  });
});
test('self-test tool returns actual failures, allows repair and enforces execution cap', async () => {
  const { tool, history } = createSelfTestTool(2);
  const params = { solution: 'export const solve = x => Number(x) * 2;', tests: "import test from 'node:test';import assert from 'node:assert/strict';import{solve}from'./solution.js';test('double',()=>assert.equal(solve('3'),7));" };
  await tool.execute('1', params);
  assert.equal(history[0].status, 'failed');
  await tool.execute('2', { ...params, tests: params.tests.replace(",7)", ",6)") });
  assert.equal(history[1].status, 'passed');
  const last = await tool.execute('3', params);
  assert.match(last.content[0].text, /budget exhausted/);
  assert.equal(history.length, 2);
});
