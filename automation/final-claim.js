import path from 'node:path';
import { output } from './output.js';
import { createHash } from 'node:crypto';
import { jsonRead, jsonWrite } from './runtime.js';
import { canBeFinalDay, recordFinalStar } from './finale.js';
import { parseSubmission } from './aoc.js';

async function synchronize(cache, year, day, puzzle) {
  for (const base of [cache, path.join(cache, 'rebuild-v1')]) {
    const dir = path.join(base, String(year), String(day));
    let state = await jsonRead(path.join(dir, 'state.json'), null);
    if (!state && base !== cache) continue;
    state ??= { parts: {} };
    state.parts ??= {};
    const previous = await jsonRead(path.join(dir, 'puzzle.json'), null);
    const snapshot = { ...puzzle, complete: true, eventYear: year, completionSource: 'authenticated_final_claim_check' };
    if (!snapshot.answers.length && previous?.answers?.length) {
      snapshot.answers = previous.answers;
      snapshot.acceptedAnswerSource = 'previous_authenticated_snapshot';
    }
    if (!snapshot.articles.length && previous?.articles?.length) snapshot.articles = previous.articles;
    recordFinalStar(state, true, 'authenticated_final_claim_check');
    await jsonWrite(path.join(dir, 'puzzle.json'), snapshot);
    await jsonWrite(path.join(dir, 'state.json'), state);
  }
}

// Internal finalization action, called by the existing solve/rebuild workflow.
// Hidden form values stay in memory; no model, guessed answer, or extra CLI command.
export async function claimFinalStar({ client, cache, year, day, allowSubmit = false, retryUncertain = false }) {
  if (!canBeFinalDay(year, day)) throw new Error('Final-star action requires a known final day.');
  const file = path.join(cache, String(year), String(day), 'final-claim.json');
  const record = await jsonRead(file, { attempts: 0 });
  const save = () => jsonWrite(file, record);
  const page = await client.finalClaimPage(year, day);
  const checkYear = puzzle => {
    if (puzzle.eventYear !== undefined && puzzle.eventYear !== year) throw new Error('Final-star completion year mismatch.');
  };
  checkYear(page.puzzle);
  async function complete(puzzle, submitted) {
    await synchronize(cache, year, day, puzzle);
    if (record.inflight) {
      (record.history ??= []).push({ ...record.inflight, resolution: 'authenticated completion confirmed' });
      delete record.inflight;
    }
    record.status = 'complete';
    record.confirmedAt = new Date().toISOString();
    await save();
    output.success(`Year ${year}: final star confirmed${submitted ? ' after form submission' : '; already claimed, no POST'}.`);
    return { status: 'complete', submitted };
  }
  if (page.puzzle.complete) return allowSubmit ? complete(page.puzzle, false) : { status: 'complete', submitted: false };
  if (!allowSubmit) return { status: page.form ? 'ready' : 'not_ready', submitted: false };
  const legacyPending = [];
  for (const base of [cache, path.join(cache, 'rebuild-v1')]) {
    const state = await jsonRead(path.join(base, String(year), String(day), 'state.json'), null);
    if (state?.parts?.[2]?.inflight) legacyPending.push(state.parts[2].inflight);
  }
  if ((record.inflight || legacyPending.length) && !retryUncertain) throw new Error('Final-star submission outcome is uncertain. Online completion is not confirmed; no automatic retry. Review it before explicitly using --retry-uncertain for this day.');
  if (!page.form) {
    output.warn(`Year ${year}: no eligible final-star form is available; nothing submitted. Check remaining stars or the website manually.`);
    return { status: 'not_ready', submitted: false };
  }
  const cooldown = await jsonRead(path.join(cache, 'cooldown.json'), { until: 0 });
  if (cooldown.until > Date.now()) throw new Error(`AoC cooldown until ${new Date(cooldown.until).toISOString()}; final star not submitted.`);
  if (record.inflight) (record.history ??= []).push({ ...record.inflight, resolution: 'operator-authorized retry with freshly parsed form' });
  const formHash = createHash('sha256').update(JSON.stringify(page.form.fields)).digest('hex');
  record.attempts++;
  record.status = 'pending';
  record.inflight = { at: new Date().toISOString(), formHash, action: page.form.action };
  await save(); // Durable intent before POST; never save raw hidden values.
  output.run(`Year ${year}: submitting the website's final-star form once; no model or guessed answer.`);
  try {
    const html = await client.request(page.form.action, page.form.fields);
    const verdict = parseSubmission(html);
    record.lastVerdict = verdict.status;
    await save();
    if (verdict.eventYear !== undefined && verdict.eventYear !== year) throw new Error('Final-star response belongs to a different year; pending state retained.');
    const confirmation = await client.finalClaimPage(year, day);
    checkYear(confirmation.puzzle);
    if (confirmation.puzzle.complete) return await complete(confirmation.puzzle, true);
    if (verdict.status === 'cooldown') {
      const until = Date.now() + verdict.wait * 1000;
      await jsonWrite(path.join(cache, 'cooldown.json'), { until });
      (record.history ??= []).push({ ...record.inflight, resolution: 'server cooldown; claim not confirmed' });
      delete record.inflight;
      record.status = 'cooldown';
      await save();
      throw new Error(`Final-star action paused until ${new Date(until).toISOString()}.`);
    }
    throw new Error('Final-star completion was not confirmed after POST; pending state retained. Do not blindly retry.');
  } catch (error) {
    record.lastError = error.diagnostic ?? { phase: 'claim or confirmation', detail: 'Unconfirmed final-star action; inspect online state' };
    await save();
    throw error;
  }
}
