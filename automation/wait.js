import { setTimeout as delay } from 'node:timers/promises';
import { isFinalDay } from './finale.js';

export const RELEASE_BUFFER_MS = 3000;
export const CHECK_INTERVAL_MS = 15000;
export const MAX_RELEASE_CHECKS = 5;
export const RELEASE_GRACE_MS = 120000;
const MAX_SLEEP_MS = 60000; // Avoid long Node timer overflow and recheck the wall clock.

export function releaseTime(year, day) {
  if (!Number.isInteger(year) || year < 2015 || year > 9999 || !Number.isInteger(day) || day < 1 || day > 25) throw new Error('Invalid release year or day.');
  const knownLastDay = Array.from({ length: 25 }, (_, i) => i + 1).find(d => isFinalDay(year, d));
  if (knownLastDay && day > knownLastDay) throw new Error(`Year ${year} has only ${knownLastDay} days; Day ${day} does not exist.`);
  // AoC releases at midnight EST (fixed UTC-5), on December DAY.
  // Do not use the machine's local timezone or an EDT offset.
  return Date.UTC(year, 11, day, 5, 0, 0);
}
function remainingText(ms) {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 3600)}h ${Math.floor(seconds % 3600 / 60)}m ${seconds % 60}s`;
}

export async function waitForPuzzleRelease({ client, year, day, signal, now = Date.now,
  sleep = (ms, abortSignal) => delay(ms, undefined, { signal: abortSignal }), log = console.log }) {
  const release = releaseTime(year, day);
  signal?.throwIfAborted();
  if (now() < release) {
    const target = release + RELEASE_BUFFER_MS;
    log(`Waiting for ${year} Day ${day}: December ${day} 00:00 EST (UTC-5), ${new Date(release).toISOString()}. A 3-second buffer follows release.`);
    log('No Pi calls or AoC polling while waiting. Keep this process running; it cannot wake a sleeping computer.');
    let lastBucket;
    while (now() < target) {
      signal?.throwIfAborted();
      const remaining = target - now();
      if (remaining <= 0) break;
      const bucket = remaining > 3600000 ? `hours:${Math.ceil(remaining / 3600000)}` : `minutes:${Math.ceil(remaining / 60000)}`;
      if (bucket !== lastBucket) {
        log(`Time until release check: ${remainingText(remaining)}.`);
        lastBucket = bucket;
      }
      await sleep(Math.min(remaining, MAX_SLEEP_MS), signal);
    }
  }
  const graceEnd = release + RELEASE_GRACE_MS;
  for (let attempt = 1; attempt <= MAX_RELEASE_CHECKS; attempt++) {
    signal?.throwIfAborted();
    if (attempt > 1 && now() >= graceEnd) break;
    // Auth, HTTP, network, and parser errors deliberately propagate. They are
    // not evidence of an unreleased puzzle and must not trigger polling retries.
    const days = await client.calendar(year, { signal });
    signal?.throwIfAborted();
    if (days.includes(day)) {
      log(`${year} Day ${day} is released; continuing the normal solve workflow.`);
      return days;
    }
    if (attempt === MAX_RELEASE_CHECKS || now() >= graceEnd) break;
    log(`Release check ${attempt}/${MAX_RELEASE_CHECKS}: Day ${day} is not listed yet; checking again shortly.`);
    await sleep(Math.min(CHECK_INTERVAL_MS, Math.max(0, graceEnd - now())), signal);
  }
  throw new Error(`Day ${day} is still not listed for ${year} after its scheduled release. Stopped without starting Pi; check the event schedule and website. --wait does not wait indefinitely after release.`);
}

export async function waitWithSignals(options, signalTarget = process) {
  const controller = new AbortController();
  const cancel = () => {
    const error = new Error('Release wait cancelled; no Pi run or answer submission was started.');
    error.code = 'WAIT_CANCELLED';
    controller.abort(error);
  };
  signalTarget.once('SIGINT', cancel);
  signalTarget.once('SIGTERM', cancel);
  try { return await waitForPuzzleRelease({ ...options, signal: controller.signal }); }
  catch (error) { if (controller.signal.aborted) throw controller.signal.reason; throw error; }
  finally {
    signalTarget.removeListener('SIGINT', cancel);
    signalTarget.removeListener('SIGTERM', cancel);
  }
}
