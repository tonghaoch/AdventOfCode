import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { EventEmitter } from 'node:events';
import { releaseTime, waitForPuzzleRelease, waitWithSignals, MAX_RELEASE_CHECKS, RELEASE_BUFFER_MS } from '../wait.js';
import { AocClient } from '../aoc.js';
import { execute } from '../runtime.js';

const release = releaseTime(2024, 1);
function clock(start, responses = [[1]]) {
  let time = start, calls = 0;
  const sleeps = [], requestedAt = [], logs = [];
  return {
    sleeps, requestedAt, logs, calls: () => calls, now: () => time, advance: ms => { time += ms; },
    options: { year: 2024, day: 1, now: () => time, log: text => logs.push(text),
      sleep: async ms => { sleeps.push(ms); time += ms; },
      client: { calendar: async year => { assert.equal(year, 2024); requestedAt.push(time); return responses[Math.min(calls++, responses.length - 1)]; } },
    },
  };
}
test('release schedule is December midnight EST, independent of local timezone', () => {
  assert.equal(new Date(release).toISOString(), '2024-12-01T05:00:00.000Z');
  assert.equal(new Date(releaseTime(2024, 25)).toISOString(), '2024-12-25T05:00:00.000Z');
  assert.equal(new Date(releaseTime(2025, 12)).toISOString(), '2025-12-12T05:00:00.000Z');
  for (const [year, day] of [[2025, 13], [2024, 26], [2024, 0], [2014, 1], [2024, 1.5], [NaN, 1]]) assert.throws(() => releaseTime(year, day));
});
test('waiting makes no early HTTP request and includes the release buffer', async () => {
  const c = clock(release - 90000);
  assert.deepEqual(await waitForPuzzleRelease(c.options), [1]);
  assert.deepEqual(c.requestedAt, [release + RELEASE_BUFFER_MS]);
  assert.deepEqual(c.sleeps, [60000, 33000]);
  assert.ok(c.logs.some(line => line.includes('00:00 EST (UTC-5)')));
});
test('already released dates are checked immediately without sleeping', async () => {
  const c = clock(release + 3600000, [[1, 2]]);
  assert.deepEqual(await waitForPuzzleRelease(c.options), [1, 2]);
  assert.equal(c.calls(), 1);
  assert.deepEqual(c.sleeps, []);
});
test('long waits use small timers rather than overflowing Node timer limits', async () => {
  const c = clock(release - 30 * 86400000);
  await waitForPuzzleRelease(c.options);
  assert.ok(c.sleeps.length > 1000);
  assert.ok(c.sleeps.every(ms => ms > 0 && ms <= 60000));
  assert.equal(c.calls(), 1);
  assert.ok(c.logs.length < 1000); // Hourly messages until the final hour.
});
test('a delayed release is checked politely and stops once the link appears', async () => {
  const c = clock(release - 1000, [[], [], [1]]);
  await waitForPuzzleRelease(c.options);
  assert.equal(c.calls(), 3);
  assert.deepEqual(c.sleeps, [4000, 15000, 15000]);
});
test('missing release is bounded by the request count', async () => {
  const c = clock(release, [[]]);
  await assert.rejects(waitForPuzzleRelease(c.options), /does not wait indefinitely/);
  assert.equal(c.calls(), MAX_RELEASE_CHECKS);
  assert.equal(c.sleeps.length, MAX_RELEASE_CHECKS - 1);
});
test('a historical missing day fails after one lookup, without waiting for another year', async () => {
  const c = clock(release + 86400000, [[]]);
  await assert.rejects(waitForPuzzleRelease(c.options), /not listed/);
  assert.equal(c.calls(), 1);
  assert.deepEqual(c.sleeps, []);
});
test('slow responses cannot extend the release-check grace period indefinitely', async () => {
  const c = clock(release, [[]]);
  const calendar = c.options.client.calendar;
  c.options.client.calendar = async year => { const result = await calendar(year); c.advance(50000); return result; };
  await assert.rejects(waitForPuzzleRelease(c.options), /not listed/);
  assert.equal(c.calls(), 2);
});
test('login, network and parsing errors are not mistaken for unreleased puzzles', async () => {
  for (const message of ['Login required', 'AoC HTTP 503', 'ECONNRESET', 'Invalid calendar']) {
    const c = clock(release);
    let calls = 0;
    const error = new Error(message);
    c.options.client.calendar = async () => { calls++; throw error; };
    await assert.rejects(waitForPuzzleRelease(c.options), e => e === error);
    assert.equal(calls, 1);
    assert.deepEqual(c.sleeps, []);
  }
});
test('resuming after computer sleep rechecks the wall clock without replaying missed checks', async () => {
  const c = clock(release - 90000);
  c.options.sleep = async () => c.advance(5 * 3600000);
  await waitForPuzzleRelease(c.options);
  assert.equal(c.calls(), 1);
  assert.ok(c.requestedAt[0] > release);
});
test('a backward wall-clock adjustment does not cause an early request', async () => {
  const c = clock(release - 10000);
  let calls = 0;
  c.options.sleep = async ms => c.advance(ms - (calls++ === 0 ? 10000 : 0));
  await waitForPuzzleRelease(c.options);
  assert.equal(c.requestedAt[0], release + RELEASE_BUFFER_MS);
});
test('abort during waiting starts no network requests', async () => {
  const c = clock(release - 60000), controller = new AbortController();
  const reason = new Error('test cancellation');
  c.options.sleep = async () => controller.abort(reason);
  await assert.rejects(waitForPuzzleRelease({ ...c.options, signal: controller.signal }), e => e === reason);
  assert.equal(c.calls(), 0);
});
test('calendar GET receives cancellation and does not retry', { timeout: 3000 }, async () => {
  const controller = new AbortController();
  let entered, requests = 0;
  const started = new Promise(resolve => { entered = resolve; });
  const client = new AocClient({ session: 'test', userAgent: 'test', interval: 0,
    fetchImpl: (_url, { signal }) => new Promise((_resolve, reject) => {
      requests++;
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
      entered();
    }),
  });
  const request = client.calendar(2024, { signal: controller.signal });
  await started;
  controller.abort();
  await assert.rejects(request);
  assert.equal(requests, 1);
});
test('signal wrapper cleans up listeners on success and cancellation', async () => {
  const before = ['SIGINT', 'SIGTERM'].map(name => process.listenerCount(name));
  await waitWithSignals(clock(release + 10000).options);
  assert.deepEqual(['SIGINT', 'SIGTERM'].map(name => process.listenerCount(name)), before);
  const c = clock(release - 60000), signals = new EventEmitter();
  c.options.sleep = async () => { signals.emit('SIGINT'); };
  await assert.rejects(waitWithSignals(c.options, signals), e => e.code === 'WAIT_CANCELLED');
  assert.equal(c.calls(), 0);
  assert.deepEqual(['SIGINT', 'SIGTERM'].map(name => signals.listenerCount(name)), [0, 0]);
  assert.deepEqual(['SIGINT', 'SIGTERM'].map(name => process.listenerCount(name)), before);
});
test('CLI rejects unsupported wait combinations before credentials or networking', async () => {
  const cli = fileURLToPath(new URL('../cli.js', import.meta.url));
  for (const args of [
    ['solve', '--year', '2024', '--pending', '--wait'],
    ['solve', '--year', '2024', '--rebuild', '--wait'],
    ['doctor', '--year', '2024', '--day', '1', '--wait'],
  ]) await assert.rejects(execute(process.execPath, [cli, ...args]), /--wait requires solve and a single --day/);
  await assert.rejects(execute(process.execPath, [cli, 'solve', '--year', '2025', '--day', '13', '--wait']), /does not exist/);
});
