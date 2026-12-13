import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { output } from './output.js';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { canBeFinalDay, completedEventYear } from './finale.js';
import { dayCacheDir, readPublishedArtifacts, withRunLock } from './runtime.js';
import { solveDay } from './solver.js';

// Explicit offline repair using a stored server response, not a simulated live login.
export async function recoverFinal({ root, cache, year, day }) {
  if (!canBeFinalDay(year, day)) throw new Error('Not an eligible final-star day');
  const dir = dayCacheDir(cache, year, day);
  const stateText = await readFile(path.join(dir, 'state.json'), 'utf8');
  const puzzleText = await readFile(path.join(dir, 'puzzle.json'), 'utf8');
  const state = JSON.parse(stateText), puzzle = JSON.parse(puzzleText);
  if (completedEventYear(state.parts?.[2]?.feedback) !== year) throw new Error('No stored server completion response for this year; online reconciliation is required.');
  if (!state.parts?.[1]?.correct || !puzzle.answers?.[0] || state.parts[1].candidate !== puzzle.answers[0]) throw new Error('Part 1 acceptance evidence is missing or inconsistent.');
  if (!await readPublishedArtifacts(root, year, day)) throw new Error('Review and install Part 1-only solution files in the repository first.');
  for (const [name, text] of [['state', stateText], ['puzzle', puzzleText]]) {
    try { await writeFile(path.join(dir, `${name}.before-final-recovery.json`), text, { flag: 'wx', mode: 0o600 }); }
    catch (e) { if (e.code !== 'EEXIST') throw e; }
  }
  const recovered = { ...puzzle, complete: true, eventYear: year, completionSource: 'stored_submission_response' };
  const unavailable = async () => { throw new Error('Offline recovery must not invoke input download, model, or answer submission'); };
  await solveDay({ root, cache, year, day, submit: false, commit: false, attempts: 0, timeout: 0,
    completionEvidence: 'stored_submission_response', generateImpl: unavailable,
    client: { puzzle: async () => recovered, input: unavailable, submit: unavailable },
  });
  output.success('Recovered final-star state from stored server evidence; no network, model call, submission, or Git commit.');
}
async function main() {
  const { values } = parseArgs({ options: { cache: { type: 'string' }, year: { type: 'string' }, day: { type: 'string' } } });
  if (!values.cache) throw new Error('Specify --cache with the account cache directory, not a cookie');
  const root = fileURLToPath(new URL('../', import.meta.url));
  await withRunLock(root, () => recoverFinal({ root, cache: path.resolve(values.cache), year: Number(values.year), day: Number(values.day) }), {
    command: `recover-final ${values.year} day ${values.day}`,
  });
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(e => { output.error(e.message); process.exitCode = 1; });
