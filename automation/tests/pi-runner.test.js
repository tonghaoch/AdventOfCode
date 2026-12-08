import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { PiRunner } from '../pi-runner.js';
import { createTiming } from '../timing.js';
const workerPath = fileURLToPath(new URL('./fixtures/fake-pi-worker.js', import.meta.url));
function runner(t, extra = {}) {
  const instance = new PiRunner({ workerPath, startupTimeout: 5000, ...extra });
  t.after(() => instance.dispose());
  return instance;
}
test('prewarm makes no model request, strips AoC credentials and reuses a single process', async t => {
  const events = [];
  const previous = process.env.AOC_SESSION;
  process.env.AOC_SESSION = 'private-test-cookie';
  const r = runner(t, { onEvent: (stage, details) => events.push({ stage, ...details }) });
  try { await r.start(); } finally { if (previous === undefined) delete process.env.AOC_SESSION; else process.env.AOC_SESSION = previous; }
  assert.equal(r.readyDetails.hasAocCredentials, false);
  assert.deepEqual(events.map(e => e.stage), ['worker_start', 'worker_ready']);
  const pid = r.readyDetails.workerPid;
  const first = await r.generate({ mode: 'solve', year: 2024, day: 1, part: 1 }, 3000);
  const second = await r.generate({ mode: 'solve', year: 2024, day: 1, part: 2 }, 3000);
  const finalized = await r.generate({ mode: 'finalize', year: 2024, day: 1, parts: 2, solution: second.solution }, 3000);
  assert.equal(r.readyDetails.workerPid, pid);
  assert.notEqual(first._meta.requestId, second._meta.requestId);
  assert.equal(first._meta.thinking, 'medium');
  assert.equal(second._meta.thinking, 'high');
  assert.equal(finalized._meta.thinking, 'medium');
  assert.equal(first.tests, undefined);
  assert.equal(second.explanation, undefined);
  assert.equal(typeof finalized.tests, 'string');
  assert.equal(typeof finalized.explanation, 'string');
  assert.equal(events.filter(e => e.stage === 'worker_start').length, 1);
  assert.equal(events.filter(e => e.stage === 'model_request_started').length, 3);
});
test('disposing between ready and dispatch rejects cleanly without a pending timer', async t => {
  const events = [];
  const r = runner(t, { onEvent: stage => events.push(stage) });
  await r.start();
  const pending = r.generate({ part: 1 }, 3000);
  r.dispose();
  await assert.rejects(pending, /disposed|unavailable/);
  assert.equal(r.pending, null);
  assert.equal(r.child, null);
  assert.equal(events.includes('task_dispatched'), false);
});
test('task timeout kills the worker; a later explicit attempt can start a fresh process', async t => {
  const r = runner(t);
  await r.start();
  const pid = r.readyDetails.workerPid;
  await assert.rejects(r.generate({ action: 'hang', part: 1 }, 30), /timed out/);
  const result = await r.generate({ part: 2 }, 3000);
  assert.notEqual(r.readyDetails.workerPid, pid);
  assert.ok(result.solution.includes('2'));
});
test('crashes and invalid output reject the attempt instead of silently replaying it', async t => {
  const r = runner(t);
  await assert.rejects(r.generate({ action: 'crash', part: 1 }, 3000), /exited/);
  await assert.rejects(r.generate({ action: 'malformed', part: 1 }, 3000), /Invalid artifact/);
  const result = await r.generate({ part: 1 }, 3000);
  assert.ok(result.explanation.includes('Fresh task'));
});
test('cancellation stops pending inference and prevents future tasks', async t => {
  const controller = new AbortController(), r = runner(t, { signal: controller.signal });
  await r.start();
  const pending = r.generate({ action: 'hang', part: 1 }, 3000);
  await new Promise(resolve => setImmediate(resolve));
  controller.abort(new Error('Operator cancelled'));
  await assert.rejects(pending, /Operator cancelled/);
  await assert.rejects(r.generate({ part: 2 }, 3000), /Operator cancelled/);
  assert.equal(r.child, null);
});
test('startup timeout is separate from task timeout, allows retry after timeout, and cleanup is idempotent', async t => {
  assert.equal(new PiRunner().startupTimeout, 90000);
  const r = runner(t, { startupTimeout: 1 });
  await assert.rejects(r.start(), /prewarm timed out/);
  r.startupTimeout = 5000;
  await r.start();
  assert.equal(r.isReady(), true);
  r.dispose(); r.dispose();
  await assert.rejects(r.start(), /closed/);
});
test('timing records preserve release offsets without copying prompts or credentials', () => {
  let now = 100;
  const timing = createTiming({ releaseAt: 200, now: () => now, log: () => {} });
  timing.mark('worker_ready', { prompt: 'PRIVATE', cookie: 'PRIVATE', year: 2026 });
  now = 220;
  timing.mark('puzzle_received');
  assert.deepEqual(timing.events.map(e => e.releaseOffsetMs), [-100, 20]);
  assert.ok(!JSON.stringify(timing.events).includes('PRIVATE'));
});
