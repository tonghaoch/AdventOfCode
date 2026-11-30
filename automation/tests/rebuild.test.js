import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { rebuildDay, rebuildCache } from '../rebuild.js';
import { solveDay } from '../solver.js';
import { saveArtifacts, jsonRead, jsonWrite, git, execute } from '../runtime.js';
import { fileURLToPath } from 'node:url';

const artifacts = {
  solution: 'export const solve = (input, part) => BigInt(input.trim()) * BigInt(part);',
  tests: "import test from 'node:test';import assert from 'node:assert/strict';import{solve}from'./solution.js';test('multiply',()=>{assert.equal(solve('3',1),3n);assert.equal(solve('3',2),6n)});",
  explanation: '# New English implementation',
};
async function fixture(t, initial = ['7', '14'], day = 1) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'aoc-rebuild-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  let answers = [...initial], tasks = [], posts = [], inputs = 0;
  const cache = path.join(root, '.aoc/account');
  const options = { root, cache, year: 2024, day, attempts: 2, timeout: 1000, submit: true, commit: false,
    client: { puzzle: async () => ({ articles: ['PUBLIC_PART_ONE', 'PUBLIC_PART_TWO'], answers: [...answers], complete: answers.length === (day === 25 ? 1 : 2) }),
      input: async () => { inputs++; return '7'; },
      submit: async (_year, _day, part, answer) => { posts.push(part); answers[part - 1] = answer; return { status: 'correct', text: 'Accepted' }; } },
    generateImpl: async task => { tasks.push(task); return artifacts; },
  };
  const state = () => jsonRead(path.join(rebuildCache(cache), '2024', String(day), 'state.json'));
  return { options, state, tasks, posts, inputs: () => inputs };
}
test('completed day is rewritten without submissions or legacy code leakage; resume does not regenerate', async t => {
  const f = await fixture(t);
  const dest = path.join(f.options.root, '2024/Day01');
  await saveArtifacts(dest, { ...artifacts, explanation: 'SENTINEL_REFERENCE_ONLY' });
  await jsonWrite(path.join(f.options.cache, '2024/1/state.json'), { parts: {}, artifacts: { solution: 'SENTINEL_REFERENCE_ONLY' } });
  await rebuildDay({ ...f.options, submit: false });
  assert.equal(f.tasks.length, 2);
  assert.deepEqual(f.posts, []);
  assert.equal(f.inputs(), 1);
  assert.ok(!JSON.stringify(f.tasks).includes('SENTINEL_REFERENCE_ONLY'));
  for (const task of f.tasks) for (const key of ['input', 'answers', 'expected']) assert.ok(!Object.hasOwn(task, key));
  assert.equal(await readFile(path.join(dest, 'README.md'), 'utf8'), artifacts.explanation);
  const state = await f.state();
  assert.equal(state.parts[1].verification, 'accepted_answer_comparison');
  assert.equal(state.parts[1].inflight, undefined);
  assert.equal(state.published, true);
  await rebuildDay(f.options);
  assert.equal(f.tasks.length, 2);
  assert.deepEqual(f.posts, []);
  assert.equal((await jsonRead(path.join(f.options.cache, '2024/1/state.json'))).artifacts.solution, 'SENTINEL_REFERENCE_ONLY');
});
test('rebuild commit replaces only approved files and leaves Git clean', async t => {
  const f = await fixture(t);
  await git(f.options.root, ['init']);
  await git(f.options.root, ['config', 'user.name', 'Test']);
  await git(f.options.root, ['config', 'user.email', 'test@example.com']);
  await writeFile(path.join(f.options.root, '.gitignore'), '.aoc/\n');
  await saveArtifacts(path.join(f.options.root, '2024/Day01'), { ...artifacts, explanation: 'Old explanation' });
  await git(f.options.root, ['add', '.']);
  await git(f.options.root, ['commit', '-m', 'Initial files']);
  await rebuildDay({ ...f.options, submit: false, commit: true });
  assert.match(await git(f.options.root, ['log', '-1', '--format=%s']), /refactor\(aoc\): rebuild 2024 day 01 in JavaScript/);
  assert.equal((await git(f.options.root, ['status', '--porcelain'])).trim(), '');
  const changed = (await git(f.options.root, ['diff-tree', '--no-commit-id', '--name-only', '-r', 'HEAD'])).trim().split('\n');
  assert.ok(changed.length && changed.every(file => /^2024\/Day01\/(solution\.js|solution\.test\.js|README\.md)$/.test(file)));
  assert.deepEqual(f.posts, []);
});
test('CLI rejects ambiguous rebuild scope and unscoped uncertain retries before login', async () => {
  const cli = fileURLToPath(new URL('../cli.js', import.meta.url));
  await assert.rejects(execute(process.execPath, [cli, 'solve', '--year', '2024', '--rebuild', '--pending']), /mutually exclusive/);
  await assert.rejects(execute(process.execPath, [cli, 'solve', '--year', '2024', '--rebuild', '--submit', '--retry-uncertain']), /single --day/);
});
test('partial completion validates Part 1 locally and submits only Part 2', async t => {
  const f = await fixture(t, ['7']);
  await rebuildDay(f.options);
  assert.deepEqual(f.posts, [2]);
  assert.equal(f.tasks.length, 2);
});
test('without --submit, an unsolved part pauses and resumes the saved candidate later', async t => {
  const f = await fixture(t, ['7']);
  await rebuildDay({ ...f.options, submit: false });
  assert.deepEqual(f.posts, []);
  assert.equal((await f.state()).parts[2].inflight, undefined);
  assert.equal((await f.state()).published, undefined);
  await rebuildDay(f.options);
  assert.deepEqual(f.posts, [2]);
  assert.equal(f.tasks.length, 2);
});
test('accepted-answer mismatches consume bounded local attempts, never POST or leak gold', async t => {
  const f = await fixture(t);
  const bad = { ...artifacts, solution: artifacts.solution.replace('BigInt(part);', 'BigInt(part) + 1n;'), tests: artifacts.tests.replace('3n)', '4n)').replace('6n)', '7n)') };
  const feedback = [];
  await assert.rejects(rebuildDay({ ...f.options, generateImpl: async task => { feedback.push(task.feedback); return bad; } }), /attempt limit/);
  assert.equal((await f.state()).parts[1].attempts, 2);
  assert.deepEqual(f.posts, []);
  assert.match(feedback[1], /expected answer is withheld/);
  assert.ok(!feedback[1].includes('7'));
});
test('Day 25 rebuild generates only the computational Part 1, not the final star', async t => {
  const f = await fixture(t, ['7'], 25);
  await saveArtifacts(path.join(f.options.root, '2024/Day25'), { ...artifacts, explanation: 'OLD_FINAL_DAY' });
  await rebuildDay(f.options);
  assert.deepEqual(f.tasks.map(t => t.part), [1]);
  assert.deepEqual(f.posts, []);
  assert.equal(await readFile(path.join(f.options.root, '2024/Day25/README.md'), 'utf8'), artifacts.explanation);
  assert.equal((await f.state()).finalStar.status, 'complete');
});
test('concurrent edits to old files are not overwritten by rebuild publication', async t => {
  const f = await fixture(t);
  const dest = path.join(f.options.root, '2024/Day01');
  await saveArtifacts(dest, { ...artifacts, explanation: 'Original' });
  await assert.rejects(rebuildDay({ ...f.options, generateImpl: async () => { await writeFile(path.join(dest, 'README.md'), 'HUMAN_EDIT'); return artifacts; } }), /Refusing to overwrite changed file/);
  assert.equal(await readFile(path.join(dest, 'README.md'), 'utf8'), 'HUMAN_EDIT');
  assert.equal((await f.state()).published, undefined);
});
test('rebuild respects account-wide cooldown before generating or posting', async t => {
  const f = await fixture(t, []);
  await jsonWrite(path.join(f.options.cache, 'cooldown.json'), { until: Date.now() + 60000 });
  await assert.rejects(rebuildDay(f.options), /cooldown/);
  assert.equal(f.tasks.length, 0);
  assert.deepEqual(f.posts, []);
});
test('a candidate rejected by the normal run is never reposted from rebuild', async t => {
  const f = await fixture(t, []);
  await jsonWrite(path.join(f.options.cache, '2024/1/state.json'), { parts: { 1: { wrong: ['7'] } } });
  await assert.rejects(rebuildDay(f.options), /attempt limit/);
  assert.deepEqual(f.posts, []);
  assert.equal(f.tasks.length, 2);
});
test('an unresolved normal-run POST cannot be bypassed by rebuilding', async t => {
  const f = await fixture(t, []);
  await jsonWrite(path.join(f.options.cache, '2024/1/state.json'), { parts: { 1: { inflight: { answer: '7' } } } });
  await assert.rejects(rebuildDay(f.options), /uncertain normal-run submission/);
  assert.equal(f.tasks.length, 0);
  assert.deepEqual(f.posts, []);
});
test('a rebuild POST accepted before response loss reconciles without repost or regeneration', async t => {
  const f = await fixture(t, ['7']);
  const submit = f.options.client.submit;
  f.options.client.submit = async (...args) => { await submit(...args); throw new Error('response lost after acceptance'); };
  await assert.rejects(rebuildDay(f.options), /response lost/);
  assert.ok((await f.state()).parts[2].inflight);
  await rebuildDay(f.options);
  assert.deepEqual(f.posts, [2]);
  assert.equal(f.tasks.length, 2);
  assert.equal((await f.state()).parts[2].inflight, undefined);
  assert.equal((await f.state()).published, true);
});
test('an unresolved rebuild POST cannot be bypassed by normal solve', async t => {
  const f = await fixture(t, ['7']);
  f.options.client.submit = async () => { throw new Error('network interrupted'); };
  await assert.rejects(rebuildDay(f.options), /network interrupted/);
  assert.ok((await f.state()).parts[2].inflight);
  await assert.rejects(solveDay(f.options), /uncertain rebuild submission/);
});
