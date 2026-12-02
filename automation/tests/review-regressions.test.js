import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import path from 'node:path';
import os from 'node:os';
import { solveDay } from '../solver.js';
import { publish, git, saveArtifacts, jsonRead, jsonWrite } from '../runtime.js';
import { normalizeCancellation, exitCodeFor } from '../cancellation.js';
import { disableCacheWarming } from '../worker-settings.js';
import { AocClient } from '../aoc.js';

const artifacts = { solution: 'export const solve=()=>7;', tests: '// Fixture tests', explanation: '# English explanation' };
async function temp(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'aoc-review-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}
const cancelled = () => Object.assign(new Error('Operator cancelled'), { code: 'RUN_CANCELLED' });

test('cancellation during final verification cannot start publication or advance published state', async t => {
  const root = await temp(t), cache = path.join(root, '.aoc/account');
  const controller = new AbortController(), reason = cancelled();
  await jsonWrite(path.join(cache, '2024/1/state.json'), { parts: {}, artifacts, artifactPart: 2 });
  let published = 0;
  await assert.rejects(solveDay({ root, cache, year: 2024, day: 1, signal: controller.signal,
    initialPuzzle: { articles: ['Part one', 'Part two'], answers: ['7', '7'], complete: true },
    client: { input: async () => '7' }, submit: true, commit: true, attempts: 1, timeout: 1000,
    verifyImpl: async () => { controller.abort(reason); return '7'; },
    publishImpl: async () => { published++; },
  }), error => error === reason);
  assert.equal(published, 0);
  assert.notEqual((await jsonRead(path.join(cache, '2024/1/state.json'))).published, true);
});

for (const stopAfter of ['status', 'add']) test(`publisher starts no later Git mutation after cancellation following ${stopAfter}`, async t => {
  const root = await temp(t), work = path.join(root, '.aoc/work');
  await git(root, ['init']);
  await git(root, ['config', 'user.name', 'Test']);
  await git(root, ['config', 'user.email', 'test@example.com']);
  await writeFile(path.join(root, '.gitignore'), '.aoc/\n');
  await git(root, ['add', '.gitignore']);
  await git(root, ['commit', '-m', 'Initial state']);
  const head = await git(root, ['rev-parse', 'HEAD']);
  await saveArtifacts(work, artifacts);
  const controller = new AbortController(), reason = cancelled(), commands = [];
  await assert.rejects(publish(root, 2024, 1, work, true, {
    signal: controller.signal,
    gitImpl: async (cwd, args) => {
      commands.push(args[0]);
      const output = await git(cwd, args);
      if (args[0] === stopAfter) controller.abort(reason);
      return output;
    },
  }), error => error === reason);
  assert.deepEqual(commands, stopAfter === 'status' ? ['status'] : ['status', 'add']);
  assert.equal(await git(root, ['rev-parse', 'HEAD']), head);
  if (stopAfter === 'status') assert.equal((await git(root, ['diff', '--cached', '--name-only'])).trim(), '');
});

test('production cancellation normalization maps an abortable timer to exit 130', async () => {
  const controller = new AbortController(), reason = cancelled();
  const pending = delay(10000, undefined, { signal: controller.signal });
  controller.abort(reason);
  await assert.rejects(pending, error => {
    assert.equal(error.code, 'ABORT_ERR');
    assert.equal(normalizeCancellation(error, controller.signal), reason);
    assert.equal(exitCodeFor(normalizeCancellation(error, controller.signal)), 130);
    return true;
  });
  assert.equal(exitCodeFor(new Error('Non-cancellation failure')), 1);
});

test('production cancellation normalization maps wrapped fetch cancellation to exit 130', { timeout: 3000 }, async () => {
  const controller = new AbortController(), reason = cancelled();
  let entered;
  const started = new Promise(resolve => { entered = resolve; });
  const client = new AocClient({ session: 'test', userAgent: 'test', interval: 0, signal: controller.signal,
    fetchImpl: (_url, { signal }) => new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true }); entered();
    }),
  });
  const pending = client.calendar(2024);
  await started; controller.abort(reason);
  await assert.rejects(pending, error => {
    assert.equal(error.name, 'AocNetworkError');
    assert.equal(normalizeCancellation(error, controller.signal), reason);
    assert.equal(exitCodeFor(normalizeCancellation(error, controller.signal)), 130);
    return true;
  });
});

test('cache warming is effectively off in the pinned SDK without changing global settings', async () => {
  const { SettingsManager } = await import('@earendil-works/pi-coding-agent');
  const manager = SettingsManager.inMemory({ cacheWarming: 'streaming', retry: { enabled: false } });
  const global = structuredClone(manager.getGlobalSettings());
  manager.setCacheWarmingMode = () => assert.fail('Must not call a persisting setter');
  disableCacheWarming(manager);
  assert.equal(manager.getCacheWarmingMode(), 'off');
  assert.deepEqual(manager.getGlobalSettings(), global);
  assert.equal(manager.getRetryEnabled(), false);
});
