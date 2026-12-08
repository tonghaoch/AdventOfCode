import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { EventEmitter } from 'node:events';
import { releaseTime, waitForPuzzleRelease, waitWithSignals, MAX_RELEASE_CHECKS, PREWARM_LEAD_MS, PREWARM_MAX_ATTEMPTS, RELEASE_BUFFER_MS, CHECK_INTERVAL_MS } from '../wait.js';
import { AocClient } from '../aoc.js';
import { execute } from '../runtime.js';
import { AOC_REQUEST_INTERVAL_MS } from '../settings.js';

const release = releaseTime(2024, 1);
const puzzle = { articles: ['Public statement'], answers: [], complete: false };
const unavailable = () => Object.assign(new Error('HTTP 404'), { code: 'PUZZLE_UNAVAILABLE' });
function clock(start, responses = [puzzle]) {
  let time = start, calls = 0;
  const sleeps = [], requestedAt = [], preparedAt = [], events = [], logs = [];
  return {
    sleeps, requestedAt, preparedAt, events, logs, calls: () => calls, now: () => time, advance: ms => { time += ms; },
    options: { year: 2024, day: 1, now: () => time, log: text => logs.push(text),
      sleep: async ms => { sleeps.push(ms); time += ms; },
      prepare: async () => { preparedAt.push(time); },
      onEvent: (stage, details) => events.push({ stage, ...details }),
      client: {
        calendar: async () => assert.fail('No calendar request on the release path'),
        puzzleAtRelease: async year => {
          assert.equal(year, 2024); requestedAt.push(time);
          const response = responses[Math.min(calls++, responses.length - 1)];
          if (response instanceof Error) throw response;
          return response;
        },
      },
    },
  };
}
test('release schedule is December midnight EST, independent of local timezone', () => {
  assert.equal(new Date(release).toISOString(), '2024-12-01T05:00:00.000Z');
  assert.equal(new Date(releaseTime(2024, 25)).toISOString(), '2024-12-25T05:00:00.000Z');
  assert.equal(new Date(releaseTime(2025, 12)).toISOString(), '2025-12-12T05:00:00.000Z');
  for (const [year, day] of [[2025, 13], [2024, 26], [2024, 0], [2014, 1], [2024, 1.5], [NaN, 1]]) assert.throws(() => releaseTime(year, day));
});
test('Pi prepares at T-120 while the first puzzle request starts at T+1', async () => {
  const c = clock(release - 150000);
  assert.equal(await waitForPuzzleRelease(c.options), puzzle);
  assert.equal(PREWARM_LEAD_MS, 120000);
  assert.deepEqual(c.preparedAt, [release - PREWARM_LEAD_MS]);
  assert.deepEqual(c.requestedAt, [release + RELEASE_BUFFER_MS]);
  assert.ok(c.events.some(e => e.stage === 'puzzle_received' && e.at === release + RELEASE_BUFFER_MS));
});
test('already released dates initialize and fetch immediately', async () => {
  const c = clock(release + 3600000);
  assert.equal(await waitForPuzzleRelease(c.options), puzzle);
  assert.equal(c.calls(), 1);
  assert.deepEqual(c.sleeps, []);
  assert.equal(c.preparedAt.length, 1);
});
test('slow prewarm does not postpone the direct GET but must finish before handoff', async () => {
  const c = clock(release - 1000);
  let ready, preparationFinished = false;
  c.options.prepare = () => new Promise(resolve => { ready = () => { preparationFinished = true; resolve(); }; });
  const fetchPuzzle = c.options.client.puzzleAtRelease;
  c.options.client.puzzleAtRelease = async year => {
    assert.equal(preparationFinished, false);
    const result = await fetchPuzzle(year);
    ready();
    return result;
  };
  await waitForPuzzleRelease(c.options);
  assert.deepEqual(c.requestedAt, [release + RELEASE_BUFFER_MS]);
  assert.equal(preparationFinished, true);
});
test('transient prewarm timeout retries before release and hands off once ready', async () => {
  const c = clock(release - 150000);
  let attempts = 0;
  c.options.prepare = async () => {
    attempts++;
    c.preparedAt.push(c.now());
    if (attempts === 1) {
      c.advance(30000);
      throw new Error('Pi prewarm timed out; no model request started.');
    }
    c.advance(20000);
  };
  assert.equal(await waitForPuzzleRelease(c.options), puzzle);
  assert.equal(attempts, 2);
  assert.equal(c.calls(), 1);
  assert.deepEqual(c.requestedAt, [release + RELEASE_BUFFER_MS]);
  assert.ok(c.logs.some(line => line.includes('Pi prewarm attempt 1/3 failed')));
});
test('failed prewarm exhausts bounded retries and stops before release without fetching or inference', async () => {
  const c = clock(release - 150000);
  let attempts = 0;
  c.options.prepare = async () => { attempts++; throw new Error('SDK unavailable'); };
  await assert.rejects(waitForPuzzleRelease(c.options), /SDK unavailable/);
  assert.equal(attempts, PREWARM_MAX_ATTEMPTS);
  assert.equal(c.calls(), 0);
  assert.ok(c.now() < release);
});
test('a worker that exits after readiness stops the wait before any puzzle GET', async () => {
  const c = clock(release - 90000);
  c.options.isPrepared = () => false;
  await assert.rejects(waitForPuzzleRelease(c.options), /stopped before handoff/);
  assert.equal(c.calls(), 0);
});
test('long waits use small timers rather than overflowing Node timer limits', async () => {
  const c = clock(release - 30 * 86400000);
  await waitForPuzzleRelease(c.options);
  assert.ok(c.sleeps.length > 1000);
  assert.ok(c.sleeps.every(ms => ms > 0 && ms <= 60000));
  assert.equal(c.calls(), 1);
  assert.ok(c.logs.length < 1000);
});
test('only release-probe 404 responses receive bounded, polite retries', async () => {
  const c = clock(release - 1000, [unavailable(), unavailable(), puzzle]);
  await waitForPuzzleRelease(c.options);
  assert.equal(c.calls(), 3);
  assert.deepEqual(c.requestedAt, [release + 1000, release + 3000, release + 5000]);
});
test('response latency is included in the two-second start-to-start interval', async () => {
  const c = clock(release - 90000, [unavailable(), unavailable(), puzzle]);
  const get = c.options.client.puzzleAtRelease;
  c.options.client.puzzleAtRelease = async year => {
    try { return await get(year); } finally { c.advance(1400); }
  };
  await waitForPuzzleRelease(c.options);
  assert.deepEqual(c.requestedAt.map(at => at - release), [1000, 3000, 5000]);
});
test('slow responses delay later starts without concurrent or catch-up requests', async () => {
  const c = clock(release, [unavailable(), unavailable(), puzzle]);
  const get = c.options.client.puzzleAtRelease;
  let active = 0, maximum = 0;
  c.options.client.puzzleAtRelease = async year => {
    const first = c.calls() === 0;
    maximum = Math.max(maximum, ++active);
    try { return await get(year); } finally { if (first) c.advance(3500); active--; }
  };
  await waitForPuzzleRelease(c.options);
  assert.equal(maximum, 1);
  assert.deepEqual(c.requestedAt.map(at => at - release), [1000, 4500, 6500]);
});
test('late starts check immediately and space subsequent probes from the actual start', async () => {
  const c = clock(release + 4500, [unavailable(), puzzle]);
  await waitForPuzzleRelease(c.options);
  assert.deepEqual(c.requestedAt.map(at => at - release), [4500, 6500]);
});
test('production client and release scheduler share the two-second default without stacking delays', async () => {
  assert.equal(AOC_REQUEST_INTERVAL_MS, 2000);
  assert.equal(CHECK_INTERVAL_MS, AOC_REQUEST_INTERVAL_MS);
  assert.equal(RELEASE_BUFFER_MS, 1000);
  const c = clock(release - 90000), sent = [];
  c.options.client = new AocClient({ session: 'test', userAgent: 'test', now: c.now,
    sleep: async ms => { c.advance(ms); }, fetchImpl: async () => {
      sent.push(c.now()); c.advance(1400);
      if (sent.length < 3) return new Response('', { status: 404 });
      return new Response('<div class="user">Test</div><main><article class="day-desc">Public puzzle</article></main>');
    },
  });
  await waitForPuzzleRelease(c.options);
  assert.deepEqual(sent.map(at => at - release), [1000, 3000, 5000]);
});
test('the same global interval spaces calendar, input and answer requests', async () => {
  let now = 0;
  const sent = [];
  const client = new AocClient({ session: 'test', userAgent: 'test', now: () => now,
    sleep: async ms => { now += ms; }, fetchImpl: async (url, options) => {
      sent.push({ at: now, method: options.method }); now += 250;
      if (url.endsWith('/input')) return new Response('7');
      if (options.method === 'POST') return new Response("<main><article>That's the right answer!</article></main>");
      return new Response('<div class="user">Test</div><a href="/2024/day/1">1</a>');
    },
  });
  await Promise.all([client.calendar(2024), client.input(2024, 1), client.submit(2024, 1, 1, '7')]);
  assert.deepEqual(sent, [{ at: 0, method: 'GET' }, { at: 2000, method: 'GET' }, { at: 4000, method: 'POST' }]);
});
test('missing release is bounded by the request count', async () => {
  const c = clock(release, [unavailable()]);
  await assert.rejects(waitForPuzzleRelease(c.options), /does not wait indefinitely/);
  assert.equal(c.calls(), MAX_RELEASE_CHECKS);
  assert.deepEqual(c.requestedAt.map(at => at - release), [1000, 3000, 5000, 7000, 9000]);
});
test('a historical missing day fails after one lookup', async () => {
  const c = clock(release + 86400000, [unavailable()]);
  await assert.rejects(waitForPuzzleRelease(c.options), /still unavailable/);
  assert.equal(c.calls(), 1);
  assert.deepEqual(c.sleeps, []);
});
test('slow responses cannot extend the release-check grace period indefinitely', async () => {
  const c = clock(release, [unavailable()]);
  const get = c.options.client.puzzleAtRelease;
  c.options.client.puzzleAtRelease = async year => {
    try { return await get(year); } finally { c.advance(50000); }
  };
  await assert.rejects(waitForPuzzleRelease(c.options), /still unavailable/);
  assert.equal(c.calls(), 3);
});
test('login, network, HTTP 503 and malformed puzzle errors are not release delays', async () => {
  for (const response of [new Error('Login required'), new Error('HTTP 503'), new Error('ECONNRESET'), {}]) {
    const c = clock(release + RELEASE_BUFFER_MS, [response]);
    await assert.rejects(waitForPuzzleRelease(c.options));
    assert.equal(c.calls(), 1);
    assert.deepEqual(c.sleeps, []);
  }
});
test('resuming after sleep rechecks the wall clock without replaying missed checks', async () => {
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
  assert.equal(c.preparedAt.length, 1);
});
test('abort during waiting starts no puzzle request', async () => {
  const c = clock(release - 60000), controller = new AbortController();
  const reason = new Error('test cancellation');
  c.options.sleep = async () => controller.abort(reason);
  await assert.rejects(waitForPuzzleRelease({ ...c.options, signal: controller.signal }), e => e === reason);
  assert.equal(c.calls(), 0);
});
test('release probes distinguish 404 from authentication errors and support cancellation', { timeout: 3000 }, async () => {
  for (const status of [404, 401, 403, 429, 503]) {
    const client = new AocClient({ session: 'test', userAgent: 'test', interval: 0, fetchImpl: async () => new Response('', { status }) });
    await assert.rejects(client.puzzleAtRelease(2024, 1), e => status === 404 ? e.code === 'PUZZLE_UNAVAILABLE' : e.code !== 'PUZZLE_UNAVAILABLE');
  }
  const controller = new AbortController();
  let entered;
  const started = new Promise(resolve => { entered = resolve; });
  const client = new AocClient({ session: 'test', userAgent: 'test', interval: 0,
    fetchImpl: (_url, { signal }) => new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true }); entered();
    }),
  });
  const request = client.puzzleAtRelease(2024, 1, { signal: controller.signal });
  await started; controller.abort(); await assert.rejects(request);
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
