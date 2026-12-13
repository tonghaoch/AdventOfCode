import path from 'node:path';
import { solveDay } from './solver.js';
import { isFinalPuzzle } from './finale.js';
import { dayCacheDir, jsonRead, jsonWrite, rebuildCacheDir, snapshotPublishedFiles, publish, verify } from './runtime.js';

export const rebuildCache = cache => rebuildCacheDir(cache);

// Reuse the tested solve state machine with a private accepted-answer oracle.
// The model receives only puzzle articles and artifacts generated in this new run.
export async function rebuildDay(options) {
  const { root, cache, client, year, day } = options;
  const runCache = rebuildCache(cache);
  const dir = dayCacheDir(runCache, year, day);
  const originalFile = path.join(dir, 'original-files.json');
  let original = await jsonRead(originalFile, null);
  if (!original) {
    original = await snapshotPublishedFiles(root, year, day);
    await jsonWrite(originalFile, original);
  }
  let actual, normal, prefetched = options.initialPuzzle;
  const count = () => (isFinalPuzzle(actual, year, day) ? 1 : 2);
  async function refresh() {
    if (prefetched) { actual = prefetched; prefetched = null; }
    else {
      options.onEvent?.('puzzle_request_started', { year, day });
      actual = await client.puzzle(year, day);
      options.onEvent?.('puzzle_received', { year, day });
    }
    if (actual.complete && actual.answers.length < count()) throw new Error('Completed puzzle lacks accepted answers; cannot safely rebuild.');
    normal = await jsonRead(path.join(dayCacheDir(cache, year, day), 'state.json'), null);
    for (const [part, value] of Object.entries(normal?.parts ?? {})) {
      if (value.inflight && !actual.complete && actual.answers[Number(part) - 1] === undefined) throw new Error('An uncertain normal-run submission exists. Reconcile it without --rebuild first.');
    }
    return actual;
  }
  const proxy = {
    async puzzle() {
      await refresh();
      const needed = count();
      const state = await jsonRead(path.join(dir, 'state.json'), { parts: {} });
      const answers = [];
      for (let part = 1; part <= needed; part++) {
        const saved = state.parts[part];
        const accepted = actual.answers[part - 1];
        // A POST may have succeeded before its response was lost. Reveal that
        // checkpoint only when its saved candidate matches the accepted answer;
        // final verification still checks the stored code before publication.
        const reconciled = saved?.inflight && state.artifacts && state.artifactPart >= part && saved.candidate === accepted;
        if (accepted === undefined || (!saved?.correct && !reconciled)) break;
        answers.push(accepted);
      }
      return { ...actual, answers, complete: actual.complete && answers.length === needed, ...(needed === 1 ? { finalStar: true } : {}) };
    },
    input: () => client.input(year, day), // Never read legacy repository inputs.
    async submit(_year, _day, part, answer) {
      const expected = actual.answers[part - 1];
      if (expected !== undefined) {
        if (answer !== expected) throw new Error('Candidate does not match the accepted answer; no POST sent.');
        return { status: 'correct', text: 'Rebuilt code matched the accepted answer locally; no AoC submission.' };
      }
      if (!options.submit) throw new Error('Live submission is disabled.');
      return client.submit(year, day, part, answer);
    },
  };
  const verifyImpl = options.verifyImpl ?? verify;
  const initialPuzzle = await proxy.puzzle();
  await solveDay({ ...options, initialPuzzle, cache: runCache, cooldownCache: cache, client: proxy, preferExistingFinale: false,
    completionEvidence: 'authenticated_puzzle_page; independently rebuilt code',
    onEvent: (stage, details) => {
      if (!['puzzle_request_started', 'puzzle_received'].includes(stage)) options.onEvent?.(stage, details);
    },
    localValidation: async part => {
      if (actual.answers[part - 1] === undefined && options.submit) await refresh();
      return actual.answers[part - 1] !== undefined;
    },
    verifyImpl: async (work, input, part, opts) => {
      const answer = await verifyImpl(work, input, part, opts);
      const expected = actual.answers[part - 1];
      if (expected !== undefined && answer !== expected) throw new Error('Rebuilt solution failed accepted-answer comparison. Review the algorithm and tests; expected answer is withheld.');
      if (expected === undefined && normal?.parts?.[part]?.wrong?.includes(answer)) throw new Error('Candidate was already rejected in the normal run; no POST allowed.');
      return answer;
    },
    publishImpl: options.publishImpl ?? ((repo, y, d, work, commit, publication = {}) => publish(repo, y, d, work, commit, { ...publication, rebuild: true, original })),
  });
}
