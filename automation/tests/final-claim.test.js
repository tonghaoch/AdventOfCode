import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { AocClient, parseFinalClaimPage } from '../aoc.js';
import { claimFinalStar } from '../final-claim.js';
import { jsonRead, jsonWrite } from '../runtime.js';
import { diagnoseDay } from '../doctor.js';
import { solveDay } from '../solver.js';
import { rebuildDay, rebuildCache } from '../rebuild.js';

const form = '<form method="post" action="/2024/day/25/answer"><input type="hidden" name="level" value="2"><input type="hidden" name="csrf" value="PRIVATE_TOKEN"><input type="submit" value="Deliver the Chronicle"></form>';
const readyHtml = extra => `<div class="user">Test user</div><main><article class="day-desc">Part 1</article><p>Your puzzle answer was <code>7</code>.</p><article class="day-desc">Final star</article>${extra}</main>`;
const doneHtml = year => `<div class="user">Test user</div><main><article>Congratulations! You've finished every puzzle in Advent of Code ${year}!</article></main>`;
const artifacts = {
  solution: "export const solve=(input,part)=>{if(part!==1)throw Error('Not computational');return Number(input)};",
  tests: "import test from 'node:test';import assert from 'node:assert/strict';import{solve}from'./solution.js';test('read number',()=>assert.equal(solve('7',1),7));",
  explanation: '# Part 1 only',
};
async function fixture(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'aoc-claim-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const cache = path.join(root, '.aoc/account');
  const file = path.join(cache, '2024/25/final-claim.json');
  return { root, cache, year: 2024, day: 25, file };
}
function network(handler) {
  const calls = [];
  const client = new AocClient({ session: 'private', userAgent: 'test', interval: 0,
    fetchImpl: async (url, options) => { calls.push({ url, ...options }); return handler(url, options); } });
  return { client, calls };
}
test('claim form copies hidden fields exactly and never invents an answer', () => {
  const parsed = parseFinalClaimPage(readyHtml(form), 2024, 25);
  assert.deepEqual(parsed.form.fields, [['level', '2'], ['csrf', 'PRIVATE_TOKEN']]);
  const withAnswer = form.replace('<input type="submit"', '<input type="hidden" name="answer" value="server-provided"><input type="submit"');
  assert.equal(new URLSearchParams(parseFinalClaimPage(readyHtml(withAnswer), 2024, 25).form.fields).get('answer'), 'server-provided');
  assert.equal(parseFinalClaimPage(doneHtml(2024), 2024, 25).form, null);
  assert.equal(parseFinalClaimPage(readyHtml(''), 2024, 25).form, null);
});
test('unsafe, ambiguous, editable, and disabled claim forms are rejected', () => {
  for (const bad of [
    form.replace('/2024/day/25/answer', 'https://other.example/answer'),
    form.replace('/2024/day/25/answer', '/2024/day/24/answer'),
    form.replace('method="post"', 'method="get"'),
    form.replace('<input type="submit"', '<input name="answer"><input type="submit"'),
    form.replace('<input type="submit"', '<input type="hidden" name="level" value="2"><input type="submit"'),
    form.replace('<input type="submit"', '<input disabled type="submit"'),
    form.replace('<input type="submit"', '<input formaction="/other" type="submit"'),
    form + form,
  ]) assert.throws(() => parseFinalClaimPage(readyHtml(bad), 2024, 25));
  assert.throws(() => parseFinalClaimPage(readyHtml(form).replace('class="user"', 'class="guest"'), 2024, 25), /Authenticated/);
  assert.throws(() => parseFinalClaimPage(doneHtml(2025), 2024, 25), /different year/);
  assert.throws(() => parseFinalClaimPage(readyHtml(form), 2024, 24), /eligible final day/);
});
test('one claim POST follows a safe redirect, confirms completion and synchronizes both modes', async t => {
  const f = await fixture(t);
  for (const cache of [f.cache, rebuildCache(f.cache)]) {
    await jsonWrite(path.join(cache, '2024/25/state.json'), { parts: { 1: { correct: true }, 2: { inflight: { answer: 'legacy' } } } });
    await jsonWrite(path.join(cache, '2024/25/puzzle.json'), { articles: ['preserved statement'], answers: ['7'], complete: false });
  }
  let done = false;
  const { client, calls } = network(async (_url, options) => {
    if (options.method === 'POST') {
      assert.equal(options.body.get('csrf'), 'PRIVATE_TOKEN');
      assert.equal(options.body.has('answer'), false);
      assert.ok((await jsonRead(f.file)).inflight); // persisted before the request
      done = true;
      return new Response(null, { status: 303, headers: { location: '/2024/day/25' } });
    }
    return new Response(done ? doneHtml(2024) : readyHtml(form));
  });
  const result = await claimFinalStar({ ...f, client, allowSubmit: true, retryUncertain: true });
  assert.deepEqual(result, { status: 'complete', submitted: true });
  assert.equal(calls.filter(c => c.method === 'POST').length, 1);
  assert.equal(calls.filter(c => c.method === 'GET').length, 3);
  assert.ok(!await readFile(f.file, 'utf8').then(text => text.includes('PRIVATE_TOKEN')));
  for (const cache of [f.cache, rebuildCache(f.cache)]) {
    const state = await jsonRead(path.join(cache, '2024/25/state.json'));
    assert.equal(state.finalStar.status, 'complete');
    assert.equal(state.parts[2].inflight, undefined);
    assert.deepEqual((await jsonRead(path.join(cache, '2024/25/puzzle.json'))).answers, ['7']);
  }
  await claimFinalStar({ ...f, client, allowSubmit: true });
  assert.equal(calls.filter(c => c.method === 'POST').length, 1);
});
test('no submit permission or no eligible form means no POST', async t => {
  const f = await fixture(t);
  let page = readyHtml(form);
  const { client, calls } = network(async () => new Response(page));
  assert.equal((await claimFinalStar({ ...f, client })).status, 'ready');
  assert.equal(await jsonRead(f.file, null), null);
  page = readyHtml('');
  assert.equal((await claimFinalStar({ ...f, client, allowSubmit: true })).status, 'not_ready');
  assert.ok(calls.every(c => c.method === 'GET'));
});
test('uncertain claim is never automatically reposted', async t => {
  const f = await fixture(t);
  const { client, calls } = network(async (_url, options) => {
    if (options.method === 'POST') throw new TypeError('fetch failed', { cause: Object.assign(new Error('private details'), { code: 'ECONNRESET' }) });
    return new Response(readyHtml(form));
  });
  await assert.rejects(claimFinalStar({ ...f, client, allowSubmit: true }), /ECONNRESET/);
  await assert.rejects(claimFinalStar({ ...f, client, allowSubmit: true }), /uncertain/);
  assert.equal(calls.filter(c => c.method === 'POST').length, 1);
  assert.ok((await jsonRead(f.file)).inflight);
});
test('lost successful response is reconciled on the next GET without reposting', async t => {
  const f = await fixture(t);
  let done = false;
  const { client, calls } = network(async (_url, options) => {
    if (options.method === 'POST') { done = true; throw new Error('response lost'); }
    return new Response(done ? doneHtml(2024) : readyHtml(form));
  });
  await assert.rejects(claimFinalStar({ ...f, client, allowSubmit: true }));
  await claimFinalStar({ ...f, client, allowSubmit: true });
  assert.equal(calls.filter(c => c.method === 'POST').length, 1);
  assert.equal((await jsonRead(f.file)).status, 'complete');
});
test('an unconfirmed response never marks the event complete', async t => {
  const f = await fixture(t);
  const { client } = network(async (_url, options) => new Response(options.method === 'POST' ? '<main><article>Unknown response</article></main>' : readyHtml(form)));
  await assert.rejects(claimFinalStar({ ...f, client, allowSubmit: true }), /not confirmed/);
  assert.ok((await jsonRead(f.file)).inflight);
  assert.notEqual((await jsonRead(f.file)).status, 'complete');
});
test('an explicitly authorized retry reparses fresh form fields instead of replaying old tokens', async t => {
  const f = await fixture(t);
  let retry = false, done = false;
  const { client, calls } = network(async (_url, options) => {
    if (options.method === 'POST') {
      if (!retry) throw new Error('connection lost');
      assert.equal(options.body.get('csrf'), 'ROTATED_TOKEN');
      done = true;
      return new Response(doneHtml(2024));
    }
    return new Response(done ? doneHtml(2024) : readyHtml(retry ? form.replace('PRIVATE_TOKEN', 'ROTATED_TOKEN') : form));
  });
  await assert.rejects(claimFinalStar({ ...f, client, allowSubmit: true }));
  retry = true;
  await claimFinalStar({ ...f, client, allowSubmit: true, retryUncertain: true });
  assert.equal(calls.filter(c => c.method === 'POST').length, 2);
  const text = await readFile(f.file, 'utf8');
  assert.ok(!text.includes('PRIVATE_TOKEN') && !text.includes('ROTATED_TOKEN'));
  assert.equal((await jsonRead(f.file)).attempts, 2);
});
test('doctor recognizes shared claim uncertainty from normal and rebuild modes', async t => {
  const f = await fixture(t);
  await jsonWrite(f.file, { inflight: { at: 'prior attempt' } });
  const { client } = network(async () => new Response(readyHtml(form)));
  for (const cache of [f.cache, rebuildCache(f.cache)]) {
    const report = await diagnoseDay({ ...f, cache, client });
    assert.equal(report.finalClaimPending, true);
    assert.match(report.nextAction, /^MANUAL_REVIEW/);
  }
});
test('existing solve without --submit never invokes its final-star callback', async t => {
  const f = await fixture(t);
  await solveDay({ ...f, submit: false, commit: false, attempts: 0, timeout: 0,
    client: { puzzle: async () => ({ answers: ['7'], articles: ['Part one', 'Final star'], complete: false }), input: async () => '7' },
    generateImpl: async () => assert.fail('No computational work needed'),
    finalizeEvent: async () => assert.fail('No claim permission'),
  });
});
test('cooldown stops claim submission', async t => {
  const f = await fixture(t);
  await jsonWrite(path.join(f.cache, 'cooldown.json'), { until: Date.now() + 60000 });
  const { client, calls } = network(async () => new Response(readyHtml(form)));
  await assert.rejects(claimFinalStar({ ...f, client, allowSubmit: true }), /cooldown/);
  assert.ok(calls.every(c => c.method === 'GET'));
});
for (const mode of ['solve', 'rebuild']) test(`${mode} automatically finalizes the last day inside the existing flow`, async t => {
  const f = await fixture(t);
  let done = false, generations = 0;
  const { client, calls } = network(async (_url, options) => {
    if (options.method === 'POST') { done = true; return new Response(doneHtml(2024)); }
    if (_url.endsWith('/input')) return new Response('7');
    return new Response(done ? doneHtml(2024) : readyHtml(form));
  });
  if (mode === 'solve') {
    await jsonWrite(path.join(f.cache, '2024/25/state.json'), { parts: {}, artifacts, artifactPart: 1 });
  }
  const run = mode === 'solve' ? solveDay : rebuildDay;
  await run({ ...f, client, submit: true, commit: false, attempts: 2, timeout: 1000,
    generateImpl: async task => { assert.equal(task.part, 1); generations++; return artifacts; },
    finalizeEvent: () => claimFinalStar({ ...f, client, allowSubmit: true }),
  });
  assert.equal(generations, mode === 'rebuild' ? 1 : 0);
  assert.equal(calls.filter(c => c.method === 'POST').length, 1);
  const state = await jsonRead(path.join(mode === 'solve' ? f.cache : rebuildCache(f.cache), '2024/25/state.json'));
  assert.equal(state.finalStar.status, 'complete');
  assert.equal(state.published, true);
});
