import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { solveDay } from '../solver.js';
import { rebuildDay, rebuildCache } from '../rebuild.js';
import { jsonRead } from '../runtime.js';
import { AocClient } from '../aoc.js';

const artifacts = { solution: 'export const solve=()=>7;', tests: '// Fixture tests', explanation: '# Original English explanation' };
async function fixture(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'aoc-pipeline-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return { root, cache: path.join(root, '.aoc/account'), year: 2024, day: 1,
    initialPuzzle: { articles: ['Public Part 1'], answers: [], complete: false },
    attempts: 1, timeout: 1000, submit: false, commit: false, verifyImpl: async () => '7' };
}
test('a prefetched statement goes to generation before input finishes, without another puzzle GET', async t => {
  const f = await fixture(t);
  let inputDone = false, finishInput, started;
  const inputStarted = new Promise(resolve => { started = resolve; });
  const events = [];
  await solveDay({ ...f, onEvent: stage => events.push(stage),
    client: { puzzle: async () => assert.fail('Statement already fetched'),
      input: async () => { started(); return new Promise(resolve => { finishInput = () => { inputDone = true; resolve('7'); }; }); },
      submit: async () => assert.fail('No submission allowed'),
    },
    generateImpl: async task => {
      events.push('generation_started');
      assert.deepEqual(task.puzzle, ['Public Part 1']);
      assert.equal(Object.hasOwn(task, 'input'), false);
      await inputStarted;
      assert.equal(inputDone, false);
      finishInput();
      return artifacts;
    },
  });
  assert.ok(events.indexOf('generation_started') < events.indexOf('input_received'));
});
test('input failure retains generated code and resumes without another model call', async t => {
  const f = await fixture(t);
  let generations = 0;
  const client = { input: async () => { throw new Error('download failed'); }, submit: async () => assert.fail('No POST before validation') };
  const generateImpl = async () => { generations++; return artifacts; };
  await assert.rejects(solveDay({ ...f, client, generateImpl }), /Input unavailable/);
  let state = await jsonRead(path.join(f.cache, '2024/1/state.json'));
  assert.equal(state.pendingArtifacts.part, 1);
  assert.equal(state.parts[1].inflight, undefined);
  client.input = async () => '7';
  await solveDay({ ...f, client, generateImpl });
  state = await jsonRead(path.join(f.cache, '2024/1/state.json'));
  assert.equal(generations, 1);
  assert.equal(state.parts[1].candidate, '7');
  assert.equal(state.pendingArtifacts, undefined);
});
test('rebuild consumes the prefetched page without leaking accepted answers or redownloading it', async t => {
  const f = await fixture(t);
  let generations = 0;
  await rebuildDay({ ...f,
    client: { puzzle: async () => assert.fail('No duplicate puzzle GET'), input: async () => '7', submit: async () => assert.fail('No POST') },
    generateImpl: async task => { generations++; assert.equal(Object.hasOwn(task, 'answers'), false); return artifacts; },
  });
  assert.equal(generations, 1);
  assert.equal((await jsonRead(path.join(rebuildCache(f.cache), '2024/1/state.json'))).parts[1].candidate, '7');
});
test('cancellation does not spend the remaining model attempt budget', async t => {
  const f = await fixture(t), controller = new AbortController();
  let generations = 0;
  await assert.rejects(solveDay({ ...f, attempts: 3, signal: controller.signal,
    client: { input: async () => '7' },
    generateImpl: async () => { generations++; controller.abort(new Error('Operator cancelled')); throw controller.signal.reason; },
  }), /Operator cancelled/);
  assert.equal(generations, 1);
});
test('concurrent AoC calls remain serialized through complete response bodies', async () => {
  let finishBody, entered, calls = 0;
  const firstStarted = new Promise(resolve => { entered = resolve; });
  const client = new AocClient({ session: 'test', userAgent: 'test', interval: 0,
    fetchImpl: async () => {
      calls++;
      if (calls === 1) return { ok: true, status: 200, text: () => { entered(); return new Promise(resolve => { finishBody = () => resolve('<div class="user">Test</div>'); }); } };
      return new Response('7');
    },
  });
  const first = client.request('/2024/day/1');
  const second = client.input(2024, 1);
  await firstStarted;
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls, 1);
  finishBody();
  await Promise.all([first, second]);
  assert.equal(calls, 2);
});
