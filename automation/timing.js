import { jsonWrite } from './runtime.js';
import { createOutput } from './output.js';

// Deliberately allowlist fields: no prompts, inputs, cookies, or provider headers.
export function createTiming({ releaseAt = null, now = Date.now, log } = {}) {
  const ui = createOutput({ log });
  const startedAt = now(), events = [];
  function mark(stage, details = {}) {
    const at = Number.isFinite(details.at) ? details.at : now();
    const event = { stage, at, elapsedMs: at - startedAt };
    if (releaseAt !== null) event.releaseOffsetMs = at - releaseAt;
    for (const key of ['year', 'day', 'part', 'requestId', 'workerPid', 'durationMs', 'status']) {
      if (['string', 'number', 'boolean'].includes(typeof details[key])) event[key] = details[key];
    }
    if (events.length < 5000) events.push(event);
    ui.timing(`${stage} at ${new Date(at).toISOString()}${releaseAt === null ? '' : ` (release ${event.releaseOffsetMs >= 0 ? '+' : ''}${event.releaseOffsetMs}ms)`}${event.part ? ` part=${event.part}` : ''}`);
  }
  return { mark, events, flush: file => jsonWrite(file, { version: 1, startedAt, releaseAt, events }) };
}
