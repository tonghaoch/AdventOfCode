import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile, writeFile, mkdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { PassThrough } from 'node:stream';
import os from 'node:os';
import path from 'node:path';
import { accountCacheDir, dayCacheDir, extractJsonObject, isRebuildCache, parseArtifacts, rebuildCacheDir, runTests, runSolution, saveArtifacts, withRunLock, jsonWrite } from '../runtime.js';
import { resolvePiSettings, thinkingForTask } from '../settings.js';
import { createDaySessionRunner, promptFor, sessionKeyFor } from '../pi-worker.js';
import { buildYearReport, renderYearReport } from '../report-year.js';
import { parseCasesSpec } from '../experiments/model-benchmark.js';
import { createOutput } from '../output.js';

async function temp(t) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'aoc-eng-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

test('withRunLock writes metadata, cleans up on error, and distinguishes live vs stale locks without deleting them', async t => {
  const root = await temp(t);
  const lockPath = path.join(root, '.aoc', 'run.lock');
  let insideMetadata = null;
  await withRunLock(root, async () => {
    insideMetadata = JSON.parse(await readFile(lockPath, 'utf8'));
  }, { command: 'solve 2026 day 1' });
  assert.equal(insideMetadata.pid, process.pid);
  assert.equal(insideMetadata.command, 'solve 2026 day 1');
  assert.ok(insideMetadata.startedAt);
  await assert.rejects(readFile(lockPath, 'utf8'), { code: 'ENOENT' });

  await assert.rejects(withRunLock(root, async () => { throw new Error('boom'); }), /boom/);
  await assert.rejects(readFile(lockPath, 'utf8'), { code: 'ENOENT' });

  await mkdir(path.dirname(lockPath), { recursive: true });
  await writeFile(lockPath, JSON.stringify({ pid: 424242, command: 'solve 2026 day 2', startedAt: '2026-12-02T05:00:00.000Z' }));
  await assert.rejects(withRunLock(root, async () => {}, { isAlive: () => true }), /Another run holds \.aoc\/run\.lock \(PID 424242, solve 2026 day 2/);
  await assert.rejects(withRunLock(root, async () => {}, { isAlive: () => false }), /Stale \.aoc\/run\.lock found from PID 424242 \(solve 2026 day 2.*no longer running/);
  // Lock file must still exist — never auto-deleted.
  assert.ok(await readFile(lockPath, 'utf8'));

  // Legacy plain-PID lock format is still diagnosed cleanly.
  await writeFile(lockPath, '99999\n');
  await assert.rejects(withRunLock(root, async () => {}, { isAlive: () => false }), /Stale \.aoc\/run\.lock found from PID 99999/);
});

test('extractJsonObject handles prose-wrapped and fenced model output while rejecting ambiguous objects', () => {
  const payload = { solution: 'export const solve = () => { return 42; };' };
  assert.deepEqual(extractJsonObject(JSON.stringify(payload)), payload);
  assert.deepEqual(extractJsonObject(`Here is the answer:\n\`\`\`json\n${JSON.stringify(payload)}\n\`\`\`\nAll set.`), payload);
  assert.deepEqual(extractJsonObject(`Note: "quoted" prose {ignored} -> ${JSON.stringify(payload)} trailing note.`), payload);
  assert.deepEqual(parseArtifacts(`Sure!\n\`\`\`json\n${JSON.stringify(payload)}\n\`\`\``, 'solve'), payload);

  assert.throws(() => extractJsonObject(''), /empty/);
  assert.throws(() => extractJsonObject('[1, 2, 3]'), /valid JSON object/);
  assert.throws(() => extractJsonObject('{"a":1} and {"b":2}'), /multiple JSON objects/);
  assert.throws(() => extractJsonObject('```json\n{"a":1}\n```\n```json\n{"b":2}\n```'), /multiple JSON objects/);
});

test('runTests and runSolution report stage-specific timeout diagnostics', async t => {
  const dir = await temp(t);
  await saveArtifacts(dir, {
    solution: 'export function solve() { while (true) {} }',
    tests: "import test from 'node:test'; test('hang', async () => { await new Promise(() => {}); });",
    explanation: '# Timeout fixture',
  });
  await assert.rejects(runTests(dir, { timeout: 150 }), /Unit tests timed out after/);
  await assert.rejects(runSolution(dir, '1', 1, { timeout: 150 }), /Solution timed out after.*optimize the algorithm/);
});

test('resolvePiSettings validates overrides and CLI help reflects them dynamically', () => {
  assert.deepEqual(resolvePiSettings({}), {
    provider: 'github-copilot',
    model: 'gpt-6.2-astra',
    thinking: 'medium',
    part2Thinking: 'high',
  });
  const custom = resolvePiSettings({
    PI_AOC_PROVIDER: 'anthropic',
    PI_AOC_MODEL: 'claude-test',
    PI_AOC_THINKING: 'low',
    PI_AOC_PART2_THINKING: 'xhigh',
  });
  assert.deepEqual(custom, { provider: 'anthropic', model: 'claude-test', thinking: 'low', part2Thinking: 'xhigh' });
  assert.equal(thinkingForTask({ mode: 'solve', part: 1 }, custom), 'low');
  assert.equal(thinkingForTask({ mode: 'solve', part: 2 }, custom), 'xhigh');
  assert.equal(thinkingForTask({ mode: 'finalize', parts: 2 }, custom), 'low');
  assert.throws(() => resolvePiSettings({ PI_AOC_THINKING: 'turbo' }), /Invalid PI_AOC_THINKING/);

  const help = spawnSync(process.execPath, ['automation/cli.js', '--help'], {
    encoding: 'utf8',
    env: { ...process.env, PI_AOC_PROVIDER: 'custom-prov', PI_AOC_MODEL: 'custom-model', PI_AOC_THINKING: 'low', PI_AOC_PART2_THINKING: 'max' },
  });
  assert.equal(help.status, 0, help.stderr);
  assert.ok(help.stdout.includes('custom-prov/custom-model (part 1: low, part 2: max;'));
});

test('createDaySessionRunner reuses a session within one day, isolates across days, and resets on failure', async () => {
  assert.equal(sessionKeyFor({ year: 2026, day: 12 }), '2026-12');
  assert.equal(sessionKeyFor({ part: 1 }), null);

  let created = 0;
  let disposed = 0;
  const createdSessions = [];
  const prompts = [];
  const replies = [];

  function makeFakeSession(initialThinking) {
    const id = ++created;
    const session = {
      id,
      model: { provider: 'github-copilot', id: 'gpt-6.2-astra' },
      thinkingLevel: initialThinking,
      messages: [],
      disposed: false,
      thinkingChanges: [],
      setThinkingLevel(level) {
        this.thinkingChanges.push(level);
        if (level !== 'unsupported') this.thinkingLevel = level;
      },
      subscribe(handler) {
        this._handler = handler;
        return () => { this._handler = null; };
      },
      async prompt(text) {
        prompts.push({ sessionId: id, thinking: this.thinkingLevel, text });
        this._handler?.({ type: 'message_update', assistantMessageEvent: { type: 'text_delta' } });
        const next = replies.shift();
        if (next.throw) throw new Error(next.throw);
        this.lastText = next.text;
        this.messages.push({ role: 'assistant', stopReason: next.stopReason ?? 'stop', usage: next.usage ?? { totalTokens: 100 } });
      },
      getLastAssistantText() { return this.lastText; },
      dispose() { if (!this.disposed) { this.disposed = true; disposed++; } },
    };
    createdSessions.push(session);
    return session;
  }

  const initial = makeFakeSession('medium');
  const firstEvents = [];
  const runner = createDaySessionRunner({
    createSession: async level => makeFakeSession(level),
    initialSession: initial,
    persistAcrossTurns: true,
    onFirstStreamEvent: id => firstEvents.push(id),
  });

  // Day 1: Part 1 -> Part 2 (reused, switched to high) -> Finalize (reused, switched to medium)
  replies.push(
    { text: JSON.stringify({ solution: 'export const solve = () => 1;' }), usage: { totalTokens: 111 } },
    { text: `Updated:\n\`\`\`json\n${JSON.stringify({ solution: 'export const solve = () => 2;' })}\n\`\`\``, usage: { totalTokens: 222 } },
    { text: JSON.stringify({ tests: '// tests', explanation: '# Day 1' }), usage: { totalTokens: 333 } },
  );
  const r1 = await runner.run({ mode: 'solve', year: 2026, day: 1, part: 1, puzzle: ['PART1_HTML'] }, 'req1');
  const r2 = await runner.run({ mode: 'solve', year: 2026, day: 1, part: 2, puzzle: ['PART1_HTML', 'PART2_HTML'], previous: { solution: r1.solution } }, 'req2');
  const r3 = await runner.run({ mode: 'finalize', year: 2026, day: 1, parts: 2, puzzle: ['PART1_HTML', 'PART2_HTML'], solution: r2.solution }, 'req3');

  assert.equal(created, 1);
  assert.equal(disposed, 0);
  assert.equal(r1._meta.reusedSession, false);
  assert.equal(r2._meta.reusedSession, true);
  assert.equal(r3._meta.reusedSession, true);
  assert.deepEqual(initial.thinkingChanges, ['high', 'medium']);
  assert.deepEqual(r1._meta.usage, [{ totalTokens: 111 }]);
  assert.deepEqual(r2._meta.usage, [{ totalTokens: 222 }]);
  assert.deepEqual(r3._meta.usage, [{ totalTokens: 333 }]);
  assert.deepEqual(firstEvents, ['req1', 'req2', 'req3']);
  // Part 2 follow-up sends Part 2 statement without repeating Part 1 HTML.
  assert.ok(prompts[1].text.includes('PART2_HTML'));
  assert.ok(!prompts[1].text.includes('PART1_HTML'));
  // Finalize follow-up does not repeat full statements or solution body.
  assert.ok(!prompts[2].text.includes('PART1_HTML'));
  assert.ok(!prompts[2].text.includes('export const solve = () => 2;'));

  // Day 2: must dispose Day 1's session and start fresh (no cross-day leakage).
  replies.push({ text: 'not json at all' });
  await assert.rejects(runner.run({ mode: 'solve', year: 2026, day: 2, part: 1, puzzle: ['DAY2_P1'] }, 'req4'), /valid JSON object/);
  assert.equal(initial.disposed, true);
  assert.equal(created, 2);
  assert.equal(createdSessions[1].disposed, true); // Failed session is disposed immediately.

  // Retry after failure starts fresh with full cold-start prompt.
  replies.push({ text: JSON.stringify({ solution: 'export const solve = () => 9;' }), usage: { totalTokens: 444 } });
  const r5 = await runner.run({ mode: 'solve', year: 2026, day: 2, part: 1, puzzle: ['DAY2_P1'], feedback: 'bad json' }, 'req5');
  assert.equal(created, 3);
  assert.equal(r5._meta.reusedSession, false);
  assert.ok(prompts.at(-1).text.includes('DAY2_P1'));
  assert.ok(prompts.at(-1).text.includes('bad json'));

  runner.dispose();
  assert.equal(createdSessions[2].disposed, true);
  assert.match(promptFor({ mode: 'solve', year: 2026, day: 1, part: 1, puzzle: ['P1'] }), /normal indentation/);
});

test('buildYearReport aggregates state and timing logs without exposing answers or secrets', async t => {
  const root = await temp(t);
  const cache = path.join(root, '.aoc', '0123456789abcdef');
  await jsonWrite(path.join(cache, '2027/1/puzzle.json'), { articles: ['P1', 'P2'], answers: ['SECRET_ANS_1', 'SECRET_ANS_2'], complete: true });
  await jsonWrite(path.join(cache, '2027/1/state.json'), {
    published: true,
    parts: { 1: { attempts: 1, wrong: [] }, 2: { attempts: 2, wrong: ['SECRET_WRONG'] } },
    artifacts: {
      _meta: { elapsedMs: 12000, reusedSession: true, usage: [{ input: 100, output: 500, cacheRead: 2000, cacheWrite: 500, totalTokens: 3100, cost: { total: 0.015 } }] },
      _finalizeMeta: { elapsedMs: 4000, usage: [{ input: 50, output: 300, cacheRead: 2500, cacheWrite: 100, totalTokens: 2950, cost: { total: 0.005 } }] },
    },
  });
  await jsonWrite(path.join(cache, '2027/2/puzzle.json'), { articles: ['P1', 'P2'], answers: ['SECRET_ANS_3'], complete: true, finalStar: true });
  await jsonWrite(path.join(cache, '2027/2/state.json'), {
    published: true,
    finalStar: { status: 'complete', evidence: 'authenticated_final_claim_check' },
    parts: { 1: { attempts: 1, wrong: [] } },
    artifacts: { _meta: { elapsedMs: 8000, reusedSession: false, usage: [{ input: 80, output: 400, cacheRead: 0, cacheWrite: 1500, totalTokens: 1980, cost: { total: 0.01 } }] } },
  });
  await jsonWrite(path.join(cache, 'timings/2027-1-1700000000000-100.json'), {
    version: 1,
    releaseAt: 1000,
    events: [
      { stage: 'puzzle_received', at: 2250, elapsedMs: 1250, releaseOffsetMs: 1250 },
      { stage: 'model_request_started', at: 2300, elapsedMs: 1300, requestId: '1' },
      { stage: 'first_stream_event', at: 3800, elapsedMs: 2800, requestId: '1' },
      { stage: 'run_finished', at: 18000, elapsedMs: 17000, status: 'complete' },
    ],
  });

  const report = await buildYearReport({ cache, year: 2027 });
  assert.equal(report.summary.days, 2);
  assert.equal(report.summary.completedDays, 2);
  assert.equal(report.summary.totalAttempts, 4);
  assert.equal(report.summary.totalWrongAnswers, 1);
  assert.equal(report.summary.totalTokens, 8030);
  assert.equal(report.summary.totalCacheRead, 4500);
  assert.equal(report.summary.totalCostUsd, 0.03);
  assert.equal(report.summary.medianSolveMs, 10000);
  assert.equal(report.days[0].ttfbMs, 1500);
  assert.equal(report.days[0].releasePuzzleMs, 1250);
  assert.equal(report.days[1].finalStar, 'complete');

  const out = new PassThrough();
  let rendered = '';
  out.on('data', chunk => { rendered += chunk; });
  renderYearReport(report, createOutput({ stdout: out, env: { NO_COLOR: '1' } }));
  assert.ok(rendered.includes('AoC / Year Report / 2027'));
  assert.ok(rendered.includes('star:complete'));
  assert.ok(!(JSON.stringify(report) + rendered).includes('SECRET_'));
});

test('cache path helpers stay idempotent and model-benchmark respects detected future final days', () => {
  const account = path.join('/tmp', '.aoc', '0123456789abcdef');
  const rebuild = rebuildCacheDir(account);
  assert.equal(isRebuildCache(account), false);
  assert.equal(isRebuildCache(rebuild), true);
  assert.equal(accountCacheDir(account), account);
  assert.equal(accountCacheDir(rebuild), account);
  assert.equal(rebuildCacheDir(rebuild), rebuild);
  assert.equal(dayCacheDir(account, 2026, 12), path.join(account, '2026', '12'));

  const cases2026 = parseCasesSpec('all', 2026, { finalDay: 12 });
  assert.equal(cases2026.length, 23);
  assert.deepEqual(cases2026.at(-1), { year: 2026, day: 12, part: 1 });
  assert.deepEqual(parseCasesSpec('12', 2026, { finalDay: 12 }), [{ year: 2026, day: 12, part: 1 }]);
});
