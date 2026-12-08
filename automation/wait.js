import { setTimeout as delay } from 'node:timers/promises';
import { isFinalDay } from './finale.js';
import { AOC_REQUEST_INTERVAL_MS } from './settings.js';
import { createOutput } from './output.js';

export const PREWARM_LEAD_MS = 120000;
export const PREWARM_MAX_ATTEMPTS = 3;
export const PREWARM_RETRY_DELAY_MS = 2000;
export const RELEASE_BUFFER_MS = 1000;
export const CHECK_INTERVAL_MS = AOC_REQUEST_INTERVAL_MS;
export const MAX_RELEASE_CHECKS = 5;
export const RELEASE_GRACE_MS = 120000;
const MAX_SLEEP_MS = 60000;

export function releaseTime(year, day) {
  if (!Number.isInteger(year) || year < 2015 || year > 9999 || !Number.isInteger(day) || day < 1 || day > 25) throw new Error('Invalid release year or day.');
  const knownLastDay = Array.from({ length: 25 }, (_, i) => i + 1).find(d => isFinalDay(year, d));
  if (knownLastDay && day > knownLastDay) throw new Error(`Year ${year} has only ${knownLastDay} days; Day ${day} does not exist.`);
  return Date.UTC(year, 11, day, 5, 0, 0); // Midnight EST, not the host timezone or EDT.
}
function remainingText(ms) {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 3600)}h ${Math.floor(seconds % 3600 / 60)}m ${seconds % 60}s`;
}

export async function waitForPuzzleRelease({ client, year, day, signal, now = Date.now,
  sleep = (ms, abortSignal) => delay(ms, undefined, { signal: abortSignal }), log,
  prepare = async () => {}, isPrepared = () => true, onEvent = () => {} }) {
  const ui = createOutput({ log });
  ui.section('Release waiting and Pi prewarm');
  const release = releaseTime(year, day), prewarmAt = release - PREWARM_LEAD_MS;
  const firstProbeAt = release + RELEASE_BUFFER_MS;
  let preparation, preparationError, preparationDone = false, lastBucket;
  const mark = stage => onEvent(stage, { at: now(), year, day });
  function startPreparation() {
    if (preparation) return;
    mark('prewarm_started');
    // Observe rejection immediately, even while the clock or HTTP request is awaited.
    preparation = (async () => {
      for (let attempt = 1; attempt <= PREWARM_MAX_ATTEMPTS; attempt++) {
        signal?.throwIfAborted();
        try {
          await prepare(signal);
          preparationDone = true;
          return;
        } catch (error) {
          signal?.throwIfAborted();
          if (attempt >= PREWARM_MAX_ATTEMPTS || now() >= firstProbeAt) {
            preparationError = error;
            return;
          }
          ui.warn(`Pi prewarm attempt ${attempt}/${PREWARM_MAX_ATTEMPTS} failed (${error.message}); retrying before release.`);
          await sleep(Math.min(PREWARM_RETRY_DELAY_MS, Math.max(1, firstProbeAt - now())), signal);
        }
      }
    })().catch(error => { preparationError = error; });
  }
  function checkPreparation() {
    if (preparationError) throw preparationError;
    if (preparationDone && !isPrepared()) throw new Error('Prepared Pi worker stopped before handoff; no model task dispatched.');
  }
  signal?.throwIfAborted();
  if (now() < firstProbeAt) {
    ui.info(`Waiting for ${year} Day ${day}: December ${day} 00:00 EST (UTC-5), ${new Date(release).toISOString()}. Pi prewarms at T-${PREWARM_LEAD_MS / 1000}s; puzzle probes target T+1s, +3s, +5s, +7s, +9s.`);
    ui.warn('No model inference or puzzle requests before release. Keep this process running; it cannot wake a sleeping computer.');
  }
  while (now() < firstProbeAt) {
    signal?.throwIfAborted();
    if (now() >= prewarmAt) startPreparation();
    checkPreparation();
    const remaining = firstProbeAt - now();
    if (remaining <= 0) break;
    const bucket = remaining > 3600000 ? `hours:${Math.ceil(remaining / 3600000)}` : `minutes:${Math.ceil(remaining / 60000)}`;
    if (bucket !== lastBucket) { ui.run(`Time until direct puzzle request: ${remainingText(remaining)}.`); lastBucket = bucket; }
    // A one-second check during prewarm catches startup failures promptly.
    const untilNextStage = preparation ? remaining : prewarmAt - now();
    await sleep(Math.max(1, Math.min(preparation ? 1000 : MAX_SLEEP_MS, untilNextStage)), signal);
  }
  startPreparation(); // Late starts initialize concurrently with the first puzzle GET.
  const graceEnd = release + RELEASE_GRACE_MS;
  for (let attempt = 1; attempt <= MAX_RELEASE_CHECKS; attempt++) {
    signal?.throwIfAborted();
    checkPreparation();
    if (attempt > 1 && now() >= graceEnd) break;
    const attemptStartedAt = now();
    mark('puzzle_request_started');
    let puzzle;
    try {
      puzzle = await client.puzzleAtRelease(year, day, { signal });
      if (!Array.isArray(puzzle?.articles) || !Array.isArray(puzzle?.answers) || (!puzzle.articles.length && !puzzle.complete)) throw new Error('Invalid released puzzle structure.');
    } catch (error) {
      if (error.code !== 'PUZZLE_UNAVAILABLE') throw error;
      if (attempt === MAX_RELEASE_CHECKS || now() >= graceEnd) break;
      const nextProbeAt = attemptStartedAt + CHECK_INTERVAL_MS;
      ui.warn(`Release check ${attempt}/${MAX_RELEASE_CHECKS}: puzzle GET returned 404; retrying with at least ${CHECK_INTERVAL_MS / 1000}s between request starts.`);
      // Count from the request start, not its response. A slow response is
      // awaited fully; missed slots are not replayed or issued concurrently.
      while (now() < nextProbeAt && now() < graceEnd) {
        signal?.throwIfAborted();
        checkPreparation();
        await sleep(Math.min(nextProbeAt - now(), graceEnd - now()), signal);
      }
      continue;
    }
    mark('puzzle_received');
    // Never delay the release GET for a slow prewarm, but require readiness before
    // handing off to solving. The already-fetched puzzle is reused, not downloaded again.
    await preparation;
    signal?.throwIfAborted();
    checkPreparation();
    ui.success(`${year} Day ${day} is available; handing the fetched statement to prepared Pi.`);
    return puzzle;
  }
  throw new Error(`Day ${day} is still unavailable for ${year} after its scheduled release. Stopped without model inference; check the event schedule and website. --wait does not wait indefinitely after release.`);
}

export async function waitWithSignals(options, signalTarget = process) {
  const controller = new AbortController();
  const cancel = () => {
    const error = new Error('Release wait cancelled; no model inference or answer submission was started.');
    error.code = 'WAIT_CANCELLED';
    controller.abort(error);
  };
  signalTarget.once('SIGINT', cancel); signalTarget.once('SIGTERM', cancel);
  try { return await waitForPuzzleRelease({ ...options, signal: controller.signal }); }
  catch (error) { if (controller.signal.aborted) throw controller.signal.reason; throw error; }
  finally { signalTarget.removeListener('SIGINT', cancel); signalTarget.removeListener('SIGTERM', cancel); }
}
