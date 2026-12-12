import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { isFinalDay, isFinalPuzzle, knownFinalDay, completedEventYear } from '../finale.js';
import { AocClient, parsePuzzle, parseSubmission } from '../aoc.js';
import { claimFinalStar } from '../final-claim.js';
import { auditYear, detectFinalDay } from '../audit-year.js';
import { rebuildDay, rebuildCache } from '../rebuild.js';
import { solveDay } from '../solver.js';
import { recoverFinal } from '../recover-final.js';
import { jsonWrite, jsonRead, saveArtifacts } from '../runtime.js';

const congratulations = "Congratulations! You've finished every puzzle in Advent of Code 2025!";
const artifacts = {
  solution: "export function solve(input,part=1){if(part!==1)throw Error('Not computational');return Number(input.trim());}",
  tests: "import test from 'node:test';import assert from 'node:assert/strict';import{solve}from'./solution.js';test('part one',()=>{assert.equal(solve('7'),7);assert.throws(()=>solve('',2));});",
  explanation: '# Part 1\nThe final star is a separate completion step.',
};
async function fixture(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'aoc-finale-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return { root, cache: path.join(root, '.aoc/account'), year: 2025, day: 12 };
}
test('known final days are explicit, not inferred from the latest open day', () => {
  assert.ok(isFinalDay(2025, 12));
  assert.ok(isFinalDay(2024, 25));
  assert.equal(isFinalDay(2025, 11), false);
  assert.equal(isFinalDay(2026, 12), false);
});
test('event congratulations are parsed separately from numeric answer acceptance', () => {
  assert.equal(completedEventYear(congratulations), 2025);
  assert.equal(completedEventYear('You have completed every puzzle in Advent of Code 2024!'), 2024);
  assert.equal(completedEventYear('Only 23 stars to go.'), null);
  const html = `<main><article>${congratulations}</article></main>`;
  assert.equal(parsePuzzle(html).complete, true);
  assert.equal(parsePuzzle(html).eventYear, 2025);
  assert.equal(parseSubmission(html).status, 'event_complete');
  assert.equal(parseSubmission('<main><article>Only 23 stars to go.</article></main>').status, 'unknown');
});
test('final day generates and submits only Part 1, then publishes without guessing a final-star token', async t => {
  const f = await fixture(t);
  let answers = [], generated = 0, submitted = 0, published = 0;
  await solveDay({ ...f, submit: true, commit: false, attempts: 3, timeout: 1000,
    client: { puzzle: async () => ({ articles: ['Part 1', 'Final-star instructions'], answers: [...answers], complete: false }),
      input: async () => '7', submit: async (_year, _day, part, answer) => { assert.equal(part, 1); submitted++; answers = [answer]; return { status: 'correct', text: 'Accepted' }; } },
    generateImpl: async task => { assert.equal(task.part, 1); generated++; return artifacts; },
    publishImpl: async () => { published++; },
  });
  assert.deepEqual([generated, submitted, published], [1, 1, 1]);
  const state = await jsonRead(path.join(f.cache, '2025/12/state.json'));
  assert.equal(state.finalStar.status, 'awaiting_claim');
  assert.equal(state.parts[2], undefined);
  assert.equal(state.published, true);
});
test('wrong-year or answerless completion cannot publish a final solution', async t => {
  const f = await fixture(t);
  const base = { ...f, submit: false, commit: false, attempts: 0, timeout: 0,
    client: { puzzle: async () => ({ articles: [], answers: [], complete: true, eventYear: 2024 }), input: async () => '7' },
    publishImpl: async () => assert.fail('Must not publish'), generateImpl: async () => assert.fail('Must not generate'),
  };
  await assert.rejects(solveDay(base), /different event/);
  base.client.puzzle = async () => ({ articles: [], answers: [], complete: true, eventYear: 2025 });
  await assert.rejects(solveDay(base), /Missing accepted answers/);
});
async function seedLegacy(t, feedback = congratulations) {
  const f = await fixture(t), dir = path.join(f.cache, '2025/12');
  await mkdir(dir, { recursive: true });
  const { writeFile } = await import('node:fs/promises');
  await writeFile(path.join(dir, 'input.txt'), '7');
  await jsonWrite(path.join(dir, 'puzzle.json'), { articles: ['Part 1', 'Final star'], answers: ['7'], complete: false });
  await jsonWrite(path.join(dir, 'state.json'), { parts: { 1: { correct: true, candidate: '7', attempts: 1 }, 2: { attempts: 2, correct: false, inflight: { answer: '0', at: 'historical' }, feedback } }, artifactPart: 2, artifacts: { ...artifacts, explanation: 'Historical synthetic final-star output' }, published: false });
  await saveArtifacts(path.join(f.root, '2025/Day12'), artifacts);
  return { ...f, dir };
}
test('offline recovery preserves evidence and is idempotent, without any model or network', async t => {
  const f = await seedLegacy(t);
  const before = await readFile(path.join(f.dir, 'state.json'), 'utf8');
  await recoverFinal(f);
  let state = await jsonRead(path.join(f.dir, 'state.json'));
  assert.equal(state.finalStar.status, 'complete');
  assert.equal(state.finalStar.evidence, 'stored_submission_response');
  assert.equal(state.parts[2].kind, 'final_star');
  assert.equal(state.parts[2].inflight, undefined);
  assert.equal(state.parts[2].submissionHistory.length, 1);
  assert.equal(state.artifacts.explanation, 'Historical synthetic final-star output');
  assert.equal(await readFile(path.join(f.dir, 'state.before-final-recovery.json'), 'utf8'), before);
  await recoverFinal(f);
  state = await jsonRead(path.join(f.dir, 'state.json'));
  assert.equal(state.parts[2].submissionHistory.length, 1);
  assert.equal(state.published, true);
});
test('a live completion-only page retains accepted-answer evidence for final regression checks', async t => {
  const f = await seedLegacy(t);
  await solveDay({ ...f, submit: false, commit: false, attempts: 0, timeout: 0,
    client: { puzzle: async () => ({ articles: [], answers: [], complete: true, eventYear: 2025 }),
      input: async () => assert.fail('Input is cached'), submit: async () => assert.fail('No final-star POST') },
    generateImpl: async () => assert.fail('No final-star generation'),
  });
  const puzzle = await jsonRead(path.join(f.dir, 'puzzle.json'));
  assert.deepEqual(puzzle.answers, ['7']);
  assert.equal(puzzle.acceptedAnswerSource, 'previous_authenticated_snapshot');
  assert.equal((await jsonRead(path.join(f.dir, 'state.json'))).finalStar.status, 'complete');
});
test('offline recovery refuses a completion response for another year', async t => {
  const f = await seedLegacy(t, congratulations.replace('2025', '2024'));
  await assert.rejects(recoverFinal(f), /No stored server completion/);
  assert.ok((await jsonRead(path.join(f.dir, 'state.json'))).parts[2].inflight);
});
test('future-year final days are detected dynamically from AoC HTML without hardcoding the year', async t => {
  const f = await fixture(t);
  const year = 2027, day = 15;
  assert.equal(isFinalDay(year, day), false);
  const part1Html = '<div class="user">Test</div><main><article class="day-desc">Part 1</article><form method="post" action="/2027/day/15/answer"><input type="hidden" name="level" value="1"><input type="text" name="answer"><input type="submit" value="[Submit]"></form></main>';
  const claimReadyHtml = '<div class="user">Test</div><main><article class="day-desc">Part 1</article><p>Your puzzle answer was <code>7</code>.</p><article class="day-desc">Part 2</article><form method="post" action="/2027/day/15/answer"><input type="hidden" name="level" value="2"><input type="hidden" name="csrf" value="TOKEN"><input type="submit" value="[Finish]"></form></main>';
  const normalPart2Html = '<div class="user">Test</div><main><article class="day-desc">Part 1</article><p>Your puzzle answer was <code>7</code>.</p><article class="day-desc">Part 2</article><form method="post" action="/2027/day/15/answer"><input type="hidden" name="level" value="2"><input type="text" name="answer"><input type="submit" value="[Submit]"></form></main>';
  const awaitingStarsHtml = '<div class="user">Test</div><main><article class="day-desc">Part 1</article><p>Your puzzle answer was <code>7</code>.</p><article class="day-desc">Part 2</article><p>You do not have enough stars yet.</p></main>';
  const doneHtml = `<div class="user">Test</div><main><article>Congratulations! You've finished every puzzle in Advent of Code ${year}!</article></main>`;

  assert.equal(parsePuzzle(part1Html).finalStar, undefined);
  assert.equal(parsePuzzle(normalPart2Html).finalStar, undefined);
  assert.equal(parsePuzzle(claimReadyHtml).finalStar, true);
  assert.equal(parsePuzzle(awaitingStarsHtml).finalStar, true);
  assert.equal(parsePuzzle(doneHtml).finalStar, true);

  let stage = 'part1';
  const generatedParts = [];
  const posts = [];
  const client = new AocClient({
    session: 'private', userAgent: 'test', interval: 0,
    fetchImpl: async (url, options) => {
      if (url.endsWith('/input')) return new Response('7');
      if (options.method === 'POST') {
        const level = options.body.get('level');
        posts.push({ level, answer: options.body.get('answer'), csrf: options.body.get('csrf') });
        if (level === '1') {
          stage = 'claim';
          return new Response('<main><article>That\'s the right answer!</article></main>');
        }
        stage = 'done';
        return new Response(doneHtml);
      }
      if (stage === 'part1') return new Response(part1Html);
      if (stage === 'claim') return new Response(claimReadyHtml);
      return new Response(doneHtml);
    },
  });

  await solveDay({
    root: f.root, cache: f.cache, client, year, day, submit: true, commit: false, attempts: 2, timeout: 1000,
    generateImpl: async task => { generatedParts.push(task.part); return artifacts; },
    finalizeEvent: () => claimFinalStar({ client, cache: f.cache, year, day, allowSubmit: true }),
  });

  assert.deepEqual(generatedParts, [1]);
  assert.deepEqual(posts, [
    { level: '1', answer: '7', csrf: null },
    { level: '2', answer: null, csrf: 'TOKEN' },
  ]);
  const state = await jsonRead(path.join(f.cache, `${year}/${day}/state.json`));
  assert.equal(state.finalStar.status, 'complete');
  assert.equal(state.published, true);
});
test('submission returning event congratulations completes without ambiguous-response failure', async t => {
  const f = await fixture(t);
  const year = 2027, day = 12;
  const congrats2027 = `Congratulations! You've finished every puzzle in Advent of Code ${year}!`;
  const completedDayHtml = '<div class="user">Test</div><main><article class="day-desc">Part 1</article><p>Your puzzle answer was <code>7</code>.</p><article class="day-desc">Part 2</article><p>Both parts of this puzzle are complete! They provide two gold stars: **</p></main>';
  assert.equal(parsePuzzle(completedDayHtml).finalStar, true);
  assert.equal(isFinalPuzzle(parsePuzzle(completedDayHtml), year, day), true);

  let done = false;
  await assert.rejects(solveDay({
    root: f.root, cache: f.cache, year, day, submit: true, commit: false, attempts: 2, timeout: 1000,
    client: {
      puzzle: async () => done
        ? parsePuzzle(completedDayHtml)
        : { articles: ['Part 1', 'Part 2'], answers: ['7'], complete: false },
      input: async () => '7',
      submit: async (_y, _d, part) => {
        assert.equal(part, 2);
        done = true;
        return parseSubmission(`<main><article>${congrats2027}</article></main>`);
      },
    },
    generateImpl: async () => ({ solution: 'export const solve = (input, part) => Number(input.trim()) * (part === 2 ? 0 : 1);' }),
    publishImpl: async () => assert.fail('Legacy part-2 artifact still requires review before publishing'),
  }), /Legacy final-star solver artifacts require manual review/);

  const state = await jsonRead(path.join(f.cache, `${year}/${day}/state.json`));
  assert.equal(state.finalStar.status, 'complete');
  assert.equal(state.finalStar.evidence, 'aoc_submission_congratulations');
  assert.equal(state.parts[2].inflight, undefined);

  // Wrong-year congratulations response must be rejected without completing.
  const wrongFixture = await fixture(t);
  await assert.rejects(solveDay({
    root: wrongFixture.root, cache: wrongFixture.cache, year, day, submit: true, commit: false, attempts: 1, timeout: 1000,
    client: {
      puzzle: async () => ({ articles: ['Part 1', 'Part 2'], answers: ['7'], complete: false }),
      input: async () => '7',
      submit: async () => parseSubmission('<main><article>Congratulations! You\'ve finished every puzzle in Advent of Code 2024!</article></main>'),
    },
    generateImpl: async () => ({ solution: 'export const solve = (input, part) => Number(input.trim()) * (part === 2 ? 0 : 1);' }),
    publishImpl: async () => assert.fail('Must not publish on wrong-year response'),
  }), /different event year/);
});
test('future-year completed final day with one accepted answer republishes, rebuilds and audits without year hardcoding', async t => {
  const f = await fixture(t);
  const year = 2026, day = 12;
  const dir = path.join(f.cache, `${year}/${day}`);
  await mkdir(dir, { recursive: true });
  const { writeFile } = await import('node:fs/promises');
  await writeFile(path.join(dir, 'input.txt'), '7');
  await saveArtifacts(path.join(f.root, `${year}/Day${day}`), artifacts);
  await jsonWrite(path.join(dir, 'puzzle.json'), { articles: ['Part 1', 'Part 2'], answers: ['7'], complete: true });
  await jsonWrite(path.join(dir, 'state.json'), {
    parts: {
      1: { correct: true, candidate: '7', attempts: 1 },
      2: { correct: true, candidate: '0', attempts: 2, feedback: `Congratulations! You've finished every puzzle in Advent of Code ${year}!` },
    },
    artifactPart: 2,
    artifacts,
  });

  await recoverFinal({ root: f.root, cache: f.cache, year, day });
  const state = await jsonRead(path.join(dir, 'state.json'));
  assert.equal(state.finalStar.status, 'complete');
  assert.equal(state.published, true);

  const rebuildParts = [];
  await rebuildDay({
    root: f.root, cache: f.cache, year, day, attempts: 2, timeout: 1000, submit: false, commit: false,
    client: {
      puzzle: async () => ({ articles: ['Part 1', 'Part 2'], answers: ['7'], complete: true }),
      input: async () => '7',
      submit: async () => assert.fail('No POST needed for rebuild'),
    },
    generateImpl: async task => { rebuildParts.push(task.part); return artifacts; },
  });
  assert.deepEqual(rebuildParts, [1]);

  const { git } = await import('../runtime.js');
  await git(f.root, ['init']);
  await git(f.root, ['config', 'user.name', 'Test']);
  await git(f.root, ['config', 'user.email', 'test@example.com']);
  await writeFile(path.join(f.root, '.gitignore'), '.aoc/\n');
  await git(f.root, ['add', '.']);
  await git(f.root, ['commit', '-m', 'Seed future year audit']);
  const audit = await auditYear({ root: f.root, cache: f.cache, year });
  assert.equal(audit.summary.days, 12);
  assert.equal(audit.summary.expectedComputationalParts, 23);
  assert.equal(audit.days.at(-1).finalStar, 'complete');

  // Empty rebuild cache for a future year falls back to the parent account cache when detecting the final day.
  const partialRebuild = await fixture(t);
  await jsonWrite(path.join(partialRebuild.cache, '2026/12/puzzle.json'), { articles: ['Part 1', 'Part 2'], answers: ['7'], complete: true });
  assert.equal(await detectFinalDay({ cache: rebuildCache(partialRebuild.cache), year: 2026 }), 12);
  assert.equal(await detectFinalDay({ cache: partialRebuild.cache, year: 2014 }), null);
  assert.equal(await detectFinalDay({ cache: partialRebuild.cache, year: NaN }), null);
});
test('dynamic finale guards reject wrong-year, non-integer, two-part and non-final-form pages', async t => {
  assert.equal(knownFinalDay(2023.5), null);
  assert.equal(isFinalDay(2023.5, 25), false);

  const wrongYearDone = parsePuzzle('<div class="user">Test</div><main><article>Congratulations! You\'ve finished every puzzle in Advent of Code 2024!</article></main>');
  assert.equal(wrongYearDone.finalStar, true);
  assert.equal(isFinalPuzzle(wrongYearDone, 2026, 12), false);

  const twoAnswerDone = parsePuzzle('<div class="user">Test</div><main><article class="day-desc">Part 1</article><p>Your puzzle answer was <code>7</code>.</p><article class="day-desc">Part 2</article><p>Your puzzle answer was <code>14</code>.</p><p>Congratulations! You\'ve finished every puzzle in Advent of Code 2027!</p></main>');
  assert.equal(twoAnswerDone.finalStar, undefined);
  assert.equal(isFinalPuzzle(twoAnswerDone, 2027, 5), false);

  // Align claim-form detection with parseFinalClaimPage and require no form in <main> for awaitingFinalStar.
  const uppercaseSubmit = '<div class="user">Test</div><main><article class="day-desc">Part 1</article><p>Your puzzle answer was <code>7</code>.</p><article class="day-desc">Part 2</article><form method="post" action="/2027/day/15/answer"><input type="hidden" name="level" value="2"><input type="SUBMIT" value="[Finish]"></form></main>';
  const emptyButtonType = '<div class="user">Test</div><main><article class="day-desc">Part 1</article><p>Your puzzle answer was <code>7</code>.</p><article class="day-desc">Part 2</article><form method="post" action="/2027/day/15/answer"><input type="hidden" name="level" value="2"><button type="">[Finish]</button></form></main>';
  const unsupportedButton = '<div class="user">Test</div><main><article class="day-desc">Part 1</article><p>Your puzzle answer was <code>7</code>.</p><article class="day-desc">Part 2</article><form method="post" action="/2027/day/15/answer"><input type="hidden" name="level" value="2"><button type="button">Cancel</button><button type="submit">[Finish]</button></form></main>';
  const alteredPart2Form = '<div class="user">Test</div><main><article class="day-desc">Part 1</article><p>Your puzzle answer was <code>7</code>.</p><article class="day-desc">Part 2</article><form method="post" action="/2027/day/5/answer"><input type="text" name="answer"><input type="submit" value="[Submit]"></form></main>';
  assert.equal(parsePuzzle(uppercaseSubmit).finalStar, true);
  assert.equal(parsePuzzle(emptyButtonType).finalStar, true);
  assert.equal(parsePuzzle(unsupportedButton).finalStar, undefined);
  assert.equal(parsePuzzle(alteredPart2Form).finalStar, undefined);

  // Event-complete response on a two-part computational day publishes both parts without marking a final-star day.
  const f = await fixture(t);
  const year = 2027, day = 5;
  let done = false;
  const twoPartArtifacts = {
    solution: 'export const solve = (input, part = 1) => Number(input.trim()) * part;',
    tests: "import test from 'node:test';import assert from 'node:assert/strict';import{solve}from'./solution.js';test('both parts',()=>{assert.equal(solve('7',1),7);assert.equal(solve('7',2),14);});",
    explanation: '# Two computational parts',
  };
  await solveDay({
    root: f.root, cache: f.cache, year, day, submit: true, commit: false, attempts: 2, timeout: 1000,
    client: {
      puzzle: async () => done
        ? twoAnswerDone
        : { articles: ['Part 1', 'Part 2'], answers: ['7'], complete: false },
      input: async () => '7',
      submit: async (_y, _d, part, answer) => {
        assert.equal(part, 2);
        assert.equal(answer, '14');
        done = true;
        return parseSubmission(`<main><article>Congratulations! You've finished every puzzle in Advent of Code ${year}!</article></main>`);
      },
    },
    generateImpl: async () => twoPartArtifacts,
  });
  const state = await jsonRead(path.join(f.cache, `${year}/${day}/state.json`));
  const savedPuzzle = await jsonRead(path.join(f.cache, `${year}/${day}/puzzle.json`));
  assert.equal(state.published, true);
  assert.equal(state.finalStar, undefined);
  assert.equal(state.parts[2].kind, undefined);
  assert.equal(savedPuzzle.finalStar, undefined);
  assert.equal(await detectFinalDay({ cache: f.cache, year }), null);
});
