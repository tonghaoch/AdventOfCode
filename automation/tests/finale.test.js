import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { isFinalDay, completedEventYear } from '../finale.js';
import { parsePuzzle, parseSubmission } from '../aoc.js';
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
  assert.equal(state.finalStar.status, 'awaiting_manual_claim');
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
