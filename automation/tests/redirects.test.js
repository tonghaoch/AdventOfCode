import test from 'node:test';
import assert from 'node:assert/strict';
import { AocClient } from '../aoc.js';
import { transportCodes } from '../network-error.js';

const acceptedPage = '<div class="user">User</div><main><article class="day-desc">Puzzle</article><p>Your puzzle answer was <code>7</code>.</p></main>';
function client(fetchImpl) { return new AocClient({ session: 'private', userAgent: 'test', interval: 0, fetchImpl }); }

test('POST 303 becomes same-origin GET without body and confirms exact accepted answer', async () => {
  const calls = [];
  const c = client(async (url, options) => {
    calls.push({ url, ...options });
    return calls.length === 1 ? new Response(null, { status: 303, headers: { location: '/2025/day/1' } }) : new Response(acceptedPage);
  });
  assert.equal((await c.submit(2025, 1, 1, '7')).status, 'correct');
  assert.deepEqual(calls.map(c => c.method), ['POST', 'GET']);
  assert.equal(calls[0].headers.Origin, 'https://adventofcode.com');
  assert.equal(calls[0].headers.Referer, 'https://adventofcode.com/2025/day/1');
  assert.equal(calls[1].url, 'https://adventofcode.com/2025/day/1');
  assert.equal(calls[1].body, undefined);
  assert.equal(calls[1].headers['Content-Type'], undefined);
  assert.equal(calls[1].headers.Cookie, 'session=private');
  assert.ok(calls.every(c => c.redirect === 'manual'));
});
test('cross-origin, downgrade, and credential-bearing redirects never receive cookies', async () => {
  for (const location of ['https://other.example/answer', 'http://adventofcode.com/2025/day/1', 'https://user:secret@adventofcode.com/2025/day/1']) {
    let calls = 0;
    const c = client(async () => { calls++; return new Response(null, { status: 303, headers: { location } }); });
    await assert.rejects(c.submit(2025, 1, 1, '7'), /unsafe/);
    assert.equal(calls, 1);
  }
});
test('307 and 308 never replay answer POST, even on the same origin', async () => {
  for (const status of [307, 308]) {
    let calls = 0;
    const c = client(async () => { calls++; return new Response(null, { status, headers: { location: '/2025/day/1/answer' } }); });
    await assert.rejects(c.submit(2025, 1, 1, '7'), /refusing to replay/);
    assert.equal(calls, 1);
  }
});
test('redirect without accepted answer is not classified as success', async () => {
  let calls = 0;
  const c = client(async () => ++calls === 1 ? new Response(null, { status: 303, headers: { location: '/2025/day/1' } }) : new Response(acceptedPage.replace('7</code>', '9</code>')));
  assert.equal((await c.submit(2025, 1, 1, '7')).status, 'reconcile');
});
test('redirect loop is bounded and missing Location is rejected', async () => {
  let calls = 0;
  const c = client(async () => { calls++; return new Response(null, { status: 302, headers: { location: '/2025/day/1' } }); });
  await assert.rejects(c.puzzle(2025, 1), /limit/);
  assert.equal(calls, 4);
  await assert.rejects(client(async () => new Response(null, { status: 303 })).submit(2025, 1, 1, '7'), /missing/);
});
test('old Undici redirect failures get a specific diagnostic without raw cause logging', () => {
  assert.deepEqual(transportCodes(new TypeError('fetch failed', { cause: new Error('unexpected redirect') })), ['REDIRECT_BLOCKED']);
});
