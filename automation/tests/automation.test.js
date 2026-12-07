import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile, writeFile, mkdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { parseCalendar, parsePuzzle, parseSubmission, AocClient } from '../aoc.js';
import { parseArtifacts, saveArtifacts, verify, safeEnv, jsonRead, publish, git } from '../runtime.js';
import { solveDay } from '../solver.js';

async function temp(t) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'aoc-test-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}
const artifacts = {
  solution: "export function solve(input, part) { return BigInt(input.trim()) * BigInt(part); }",
  tests: "import test from 'node:test'; import assert from 'node:assert/strict'; import {solve} from './solution.js'; test('both parts',()=>{assert.equal(solve('7',1),7n);assert.equal(solve('7',2),14n)});",
  explanation: '# Original explanation\nMultiply a number.',
};
test('calendar discovers only released links for target year', () => {
  assert.deepEqual(parseCalendar('<a href="/2025/day/12">12</a><span>13</span><a href="/2025/day/1">1</a><a href="/2024/day/1">1</a>', 2025), [1, 12]);
});
test('parse puzzle and accepted answers', () => {
  const puzzle = parsePuzzle('<main><article class="day-desc">one</article><p>Your puzzle answer was <code>42</code>.</p><article class="day-desc">two</article></main>');
  assert.equal(puzzle.articles.length, 2);
  assert.deepEqual(puzzle.answers, ['42']);
  assert.equal(puzzle.complete, false);
  assert.throws(() => parsePuzzle('<main>Login</main>'));
});
test('classifies submissions conservatively', () => {
  const parse = text => parseSubmission(`<main><article>${text}</article></main>`);
  assert.equal(parse("That's the right answer!").status, 'correct');
  assert.equal(parse("That's not the right answer; wait one minute.").wait, 60);
  assert.equal(parse('You gave an answer too recently. You have 2m 3s left to wait.').wait, 123);
  assert.equal(parse('Did you already complete it?').status, 'reconcile');
  assert.equal(parse('Maintenance').status, 'unknown');
});
test('HTTP client authenticates, encodes POST and does not retry', async () => {
  let calls = 0;
  const client = new AocClient({ session: 'abc', userAgent: 'test contact@example.com', interval: 0,
    fetchImpl: async (url, options) => {
      calls++;
      assert.equal(url, 'https://adventofcode.com/2024/day/1/answer');
      assert.equal(options.redirect, 'manual');
      assert.equal(options.headers.Cookie, 'session=abc');
      assert.equal(options.body.get('answer'), '123');
      return new Response('unavailable', { status: 503 });
    } });
  await assert.rejects(client.submit(2024, 1, 1, '123'), /503/);
  assert.equal(calls, 1);
});
test('artifact validation, BigInt verification and missing tests', async t => {
  const dir = await temp(t);
  assert.deepEqual(parseArtifacts('```json\n' + JSON.stringify(artifacts) + '\n```'), artifacts);
  assert.throws(() => parseArtifacts('{"solution":"x"}'));
  await saveArtifacts(dir, artifacts);
  assert.equal(await verify(dir, '9007199254740993', 2), '18014398509481986');
  await writeFile(path.join(dir, 'solution.test.js'), '');
  await assert.rejects(verify(dir, '1', 1), /No passing tests/);
});
test('generated code cannot read credentials outside workspace', async t => {
  const dir = await temp(t);
  const work = path.join(dir, 'work');
  await mkdir(work);
  const secret = path.join(dir, 'secret.txt');
  await writeFile(secret, 'secret');
  await saveArtifacts(work, { ...artifacts, solution: `import {readFileSync} from 'node:fs'; export function solve(){return readFileSync(${JSON.stringify(secret)},'utf8')}` });
  await assert.rejects(verify(work, '1', 1), /denied|Access|permission/i);
  assert.equal(safeEnv().AOC_SESSION, undefined);
});
async function fixture(t, overrides = {}) {
  const root = await temp(t);
  let answers = [], posts = 0, generations = 0, publications = 0;
  const client = {
    puzzle: async () => ({ articles: answers.length ? ['one', 'two'] : ['one'], answers: [...answers], complete: answers.length === 2 }),
    input: async () => '7',
    submit: async (_y, _d, _p, answer) => { posts++; answers.push(answer); return { status: 'correct', text: 'accepted' }; },
    ...overrides,
  };
  const options = { root, cache: path.join(root, '.aoc'), client, year: 2024, day: 1, attempts: 3, timeout: 1000, submit: true, commit: true,
    generateImpl: async () => { generations++; return artifacts; },
    verifyImpl: async (_dir, _input, part) => String(part * 7),
    publishImpl: async () => { publications++; },
  };
  return { options, counts: () => ({ posts, generations, publications }), state: () => jsonRead(path.join(options.cache, '2024/1/state.json')) };
}
test('full mocked two-part workflow and resume without resubmitting', async t => {
  const f = await fixture(t);
  await solveDay(f.options);
  assert.deepEqual(f.counts(), { posts: 2, generations: 2, publications: 1 });
  await solveDay(f.options);
  assert.deepEqual(f.counts(), { posts: 2, generations: 2, publications: 2 });
});
test('resume prefers translated published files over historical cached prose', async t => {
  const f = await fixture(t);
  await solveDay(f.options);
  const published = { ...artifacts, explanation: '# Reviewed English explanation' };
  await saveArtifacts(path.join(f.options.root, '2024/Day01'), published);
  const stateFile = path.join(f.options.cache, '2024/1/state.json');
  const state = await f.state();
  state.artifacts.explanation = '\u4e2d\u6587';
  await writeFile(stateFile, JSON.stringify(state));
  await solveDay({ ...f.options, publishImpl: async (_root, _year, _day, work) => {
    assert.equal(await readFile(path.join(work, 'README.md'), 'utf8'), published.explanation);
  } });
  assert.equal((await f.state()).artifacts.explanation, '\u4e2d\u6587'); // Preserve historical output.
  assert.equal(f.counts().generations, 2);
});
test('dry run never submits or publishes', async t => {
  const f = await fixture(t);
  await solveDay({ ...f.options, submit: false, commit: false });
  assert.deepEqual(f.counts(), { posts: 0, generations: 1, publications: 0 });
});
test('saved dry-run candidate can be submitted without another model attempt', async t => {
  const f = await fixture(t);
  await solveDay({ ...f.options, attempts: 1, submit: false, commit: false });
  await solveDay({ ...f.options, attempts: 1 });
  assert.deepEqual(f.counts(), { posts: 2, generations: 2, publications: 1 });
});
test('part two regressions cannot be submitted', async t => {
  const f = await fixture(t);
  let verifications = 0;
  await assert.rejects(solveDay({ ...f.options, attempts: 1, verifyImpl: async (_dir, _input, part) => {
    verifications++;
    return part === 1 && verifications > 1 ? '999' : String(part * 7);
  } }), /attempt limit/);
  assert.equal(f.counts().posts, 1);
});
test('uncertain POST is recorded before request and never blindly repeated', async t => {
  let posts = 0;
  const f = await fixture(t, { submit: async () => { posts++; throw new Error('network lost'); } });
  await assert.rejects(solveDay(f.options), /network lost/);
  assert.equal((await f.state()).parts[1].inflight.answer, '7');
  await assert.rejects(solveDay(f.options), /outcome uncertain/);
  assert.equal(posts, 1);
});
test('explicit uncertain retry revalidates saved answer and preserves original attempt', async t => {
  const f = await fixture(t);
  const submit = f.options.client.submit;
  f.options.client.submit = async () => { throw new Error('response lost'); };
  await assert.rejects(solveDay(f.options), /response lost/);
  f.options.client.submit = submit;
  await solveDay({ ...f.options, retryUncertain: true });
  const state = await f.state();
  assert.equal(state.parts[1].submissionHistory.length, 1);
  assert.equal(state.parts[1].submissionHistory[0].answer, '7');
  assert.equal(state.parts[1].correct, true);
  assert.equal(state.parts[1].inflight, undefined);
  assert.equal(f.counts().generations, 2); // original P1 plus P2; no regeneration on retry
});
test('explicit retry refuses changed candidate and retains pending record', async t => {
  const f = await fixture(t, { submit: async () => { throw new Error('response lost'); } });
  await assert.rejects(solveDay(f.options), /response lost/);
  await assert.rejects(solveDay({ ...f.options, retryUncertain: true, verifyImpl: async () => '999' }), /no longer reproduces/);
  assert.equal((await f.state()).parts[1].inflight.answer, '7');
  assert.equal(f.counts().generations, 1);
});
test('wrong answer pauses and persists cooldown', async t => {
  const f = await fixture(t, { submit: async () => ({ status: 'wrong', text: 'too low', wait: 60 }) });
  await assert.rejects(solveDay(f.options), /paused/);
  const state = await f.state();
  assert.deepEqual(state.parts[1].wrong, ['7']);
  assert.ok(state.cooldownUntil > Date.now());
  await assert.rejects(solveDay(f.options), /cooldown/);
  await assert.rejects(solveDay({ ...f.options, day: 2 }), /cooldown/);
});
test('generation failures respect cumulative attempt budget', async t => {
  const f = await fixture(t);
  await assert.rejects(solveDay({ ...f.options, generateImpl: async () => { throw new Error('bad output'); } }), /attempt limit/);
  assert.equal((await f.state()).parts[1].attempts, 3);
  await assert.rejects(solveDay(f.options), /attempt limit/);
  assert.equal(f.counts().posts, 0);
});
test('speed-solve defers tests and explanation until after both parts are accepted', async t => {
  const f = await fixture(t);
  const calls = [];
  const verifyCalls = [];
  await solveDay({
    ...f.options,
    generateImpl: async task => {
      calls.push({ mode: task.mode, part: task.part, parts: task.parts, hasPrevSolution: !!task.previous?.solution, hasPrevTests: !!task.previous?.tests });
      if (task.mode === 'solve') return { solution: artifacts.solution };
      if (task.mode === 'finalize') return { tests: artifacts.tests, explanation: artifacts.explanation };
      throw new Error(`Unexpected mode: ${task.mode}`);
    },
    verifyImpl: async (work, input, part, opts) => {
      verifyCalls.push({ part, runUnitTests: opts?.runUnitTests });
      return verify(work, input, part, opts);
    },
    publishImpl: async (_root, _year, _day, work) => {
      assert.equal(await readFile(path.join(work, 'solution.js'), 'utf8'), artifacts.solution);
      assert.equal(await readFile(path.join(work, 'solution.test.js'), 'utf8'), artifacts.tests);
      assert.equal(await readFile(path.join(work, 'README.md'), 'utf8'), artifacts.explanation);
    },
  });
  assert.deepEqual(calls, [
    { mode: 'solve', part: 1, parts: undefined, hasPrevSolution: false, hasPrevTests: false },
    { mode: 'solve', part: 2, parts: undefined, hasPrevSolution: true, hasPrevTests: false },
    { mode: 'finalize', part: undefined, parts: 2, hasPrevSolution: false, hasPrevTests: false },
  ]);
  // During solve, unit tests are deferred; during finalization, unit tests run before publish.
  assert.deepEqual(verifyCalls, [
    { part: 1, runUnitTests: false },
    { part: 2, runUnitTests: false },
    { part: 1, runUnitTests: false },
    { part: 1, runUnitTests: true },
    { part: 2, runUnitTests: false },
  ]);
  assert.equal(f.counts().posts, 2);
  const state = await f.state();
  assert.equal(state.published, true);
  assert.equal(state.artifacts.tests, artifacts.tests);
  assert.equal(state.artifacts.explanation, artifacts.explanation);
});
test('finalization retries if generated tests fail and still publishes once passing', async t => {
  const f = await fixture(t);
  let finalizeAttempt = 0;
  let published = 0;
  await solveDay({
    ...f.options,
    generateImpl: async task => {
      if (task.mode === 'solve') return { solution: artifacts.solution };
      finalizeAttempt++;
      if (finalizeAttempt === 1) return { tests: "import test from 'node:test'; import assert from 'node:assert/strict'; test('broken', () => assert.equal(1, 2));", explanation: artifacts.explanation };
      assert.match(task.feedback, /not ok|failed/i);
      return { tests: artifacts.tests, explanation: artifacts.explanation };
    },
    verifyImpl: verify,
    publishImpl: async () => { published++; },
  });
  assert.equal(finalizeAttempt, 2);
  assert.equal(published, 1);
  assert.equal(f.counts().posts, 2);
});
test('Git publishes only allowlisted files and refuses dirty worktree', async t => {
  const root = await temp(t), work = await temp(t);
  await git(root, ['init']);
  await git(root, ['config', 'user.email', 'test@example.com']);
  await git(root, ['config', 'user.name', 'Test']);
  await writeFile(path.join(root, 'initial'), 'initial');
  await git(root, ['add', 'initial']);
  await git(root, ['commit', '-m', 'initial']);
  await saveArtifacts(work, artifacts);
  await writeFile(path.join(work, 'input.txt'), 'not for Git');
  await publish(root, 2024, 1, work, true);
  const tracked = await git(root, ['ls-files']);
  assert.ok(tracked.includes('2024/Day01/solution.js'));
  assert.ok(!tracked.includes('input.txt'));
  assert.equal((await git(root, ['status', '--porcelain'])).trim(), '');
  await writeFile(path.join(root, 'unrelated'), 'work');
  await assert.rejects(publish(root, 2024, 2, work, true), /not clean/);
  assert.equal(await readFile(path.join(root, 'unrelated'), 'utf8'), 'work');
});
