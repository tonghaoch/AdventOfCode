import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { AocClient } from '../aoc.js';
import { transportCodes, aocNetworkError } from '../network-error.js';
import { diagnoseDay } from '../doctor.js';

test('network diagnostics expose known codes, not secrets from exception messages', () => {
  const secret = 'PRIVATE_COOKIE_VALUE';
  const cause = new AggregateError([Object.assign(new Error(secret), { code: 'ECONNRESET' }), Object.assign(new Error(secret), { code: 'ETIMEDOUT' })], secret);
  const error = new TypeError(`fetch failed ${secret}`, { cause });
  cause.cause = error; // cyclic causes cannot hang diagnostics
  assert.deepEqual(transportCodes(error), ['ECONNRESET', 'ETIMEDOUT']);
  const safe = aocNetworkError(error, 'POST', '/2025/day/1/answer', 'connecting/sending');
  assert.match(safe.message, /POST.*answer.*ECONNRESET.*no automatic retry/);
  assert.ok(!JSON.stringify(safe).includes(secret));
  assert.ok(!safe.message.includes(secret));
  assert.ok(!aocNetworkError(error, 'GET', '/?session=' + secret, 'connecting/sending').message.includes(secret));
});
test('answer POST transport failure is identified and never retried', async () => {
  let calls = 0;
  const client = new AocClient({ session: 'secret', userAgent: 'test', interval: 0,
    fetchImpl: async () => { calls++; throw new TypeError('fetch failed', { cause: Object.assign(new Error('private details'), { code: 'UND_ERR_SOCKET' }) }); } });
  await assert.rejects(client.submit(2025, 1, 1, '42'), error => {
    assert.equal(error.diagnostic.method, 'POST');
    assert.deepEqual(error.diagnostic.codes, ['UND_ERR_SOCKET']);
    assert.match(error.message, /outcome may be unknown/);
    return true;
  });
  assert.equal(calls, 1);
});
test('response body failure is separately diagnosed without leaking raw error', async () => {
  const client = new AocClient({ session: 'secret', userAgent: 'test', interval: 0, fetchImpl: async () => ({ ok: true, text: async () => { throw Object.assign(new Error('secret'), { code: 'ECONNRESET' }); } }) });
  await assert.rejects(client.submit(2025, 1, 1, '42'), /reading response body.*ECONNRESET/);
});
async function fixture(t) {
  const cache = await mkdtemp(path.join(os.tmpdir(), 'aoc-doctor-'));
  t.after(() => rm(cache, { recursive: true, force: true }));
  await mkdir(path.join(cache, '2025/1'), { recursive: true });
  const file = path.join(cache, '2025/1/state.json');
  const state = JSON.stringify({ parts: { 1: { attempts: 1, candidate: 'HIDDEN_ANSWER', inflight: { answer: 'HIDDEN_ANSWER' } } }, artifacts: { solution: 'PRIVATE_CODE' } });
  await writeFile(file, state);
  return { cache, file, state };
}
test('doctor reconciles accepted online status without modifying state or exposing answers', async t => {
  const f = await fixture(t);
  let reads = 0;
  const report = await diagnoseDay({ cache: f.cache, year: 2025, day: 1,
    client: { puzzle: async () => { reads++; return { answers: ['HIDDEN_ANSWER'], complete: false }; } } });
  assert.equal(reads, 1);
  assert.equal(report.localParts[0].savedCandidateMatchesOnline, true);
  assert.match(report.nextAction, /^RESUME/);
  assert.ok(!JSON.stringify(report).includes('HIDDEN_ANSWER'));
  assert.ok(!JSON.stringify(report).includes('PRIVATE_CODE'));
  assert.equal(await readFile(f.file, 'utf8'), f.state);
});
test('doctor cannot clear unresolved submission or invoke submit', async t => {
  const f = await fixture(t);
  const report = await diagnoseDay({ cache: f.cache, year: 2025, day: 1,
    client: { puzzle: async () => ({ answers: [], complete: false }), submit: () => { throw new Error('Must not be called'); } } });
  assert.match(report.nextAction, /^MANUAL_REVIEW/);
  assert.equal(report.localParts[0].pendingSubmission, true);
  assert.equal(await readFile(f.file, 'utf8'), f.state);
});
