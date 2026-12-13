import path from 'node:path';
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import {
  dayCacheDir, jsonRead, jsonWrite, generate, saveSolution, saveArtifacts,
  verify, publish, readPublishedArtifacts, rebuildCacheDir,
} from './runtime.js';
import { canBeFinalDay, isFinalPuzzle, recordFinalStar } from './finale.js';
import { output } from './output.js';

function createInputLoader({ dir, client, year, day, signal, onEvent }) {
  let inputPromise;
  function startInput() {
    // Observe failures immediately, but do not block model inference on input I/O.
    inputPromise ??= (async () => {
      try {
        const input = await readFile(path.join(dir, 'input.txt'), 'utf8');
        onEvent('input_cached', { year, day });
        return input;
      } catch (error) { if (error.code !== 'ENOENT') throw error; }
      signal?.throwIfAborted();
      onEvent('input_request_started', { year, day });
      const input = await client.input(year, day);
      onEvent('input_received', { year, day });
      signal?.throwIfAborted();
      await writeFile(path.join(dir, 'input.txt.tmp'), input, { mode: 0o600 });
      await rename(path.join(dir, 'input.txt.tmp'), path.join(dir, 'input.txt'));
      return input;
    })().then(input => ({ input }), error => ({ error }));
    return inputPromise;
  }
  async function requireInput() {
    const result = await startInput();
    signal?.throwIfAborted();
    if (result.error) {
      const error = new Error(`Input unavailable; candidate retained and no answer submitted: ${result.error.message}`);
      error.code = 'INPUT_UNAVAILABLE';
      throw error;
    }
    return result.input;
  }
  async function settle() {
    if (inputPromise) await inputPromise;
  }
  return { startInput, requireInput, settle };
}

async function verifyAllParts({ work, input, computationalParts, answers, verifyImpl, signal }) {
  for (let part = 1; part <= computationalParts; part++) {
    if (await verifyImpl(work, input, part, { runUnitTests: part === 1 }) !== answers[part - 1]) {
      throw new Error('Final verification failed.');
    }
    signal?.throwIfAborted();
  }
}

async function finalizeDayArtifacts({
  work, input, year, day, computationalParts, puzzle, toPublish,
  attempts, timeout, signal, generateImpl, verifyImpl, state, save,
}) {
  output.section('Finalize tests and documentation');
  let feedback;
  const maxFinalizeAttempts = Math.max(2, attempts);
  for (let attempt = 1; attempt <= maxFinalizeAttempts; attempt++) {
    signal?.throwIfAborted();
    output.run(`${year} day ${day}: generating tests and explanation (${attempt}/${maxFinalizeAttempts})`);
    try {
      const generated = await generateImpl({
        mode: 'finalize',
        year,
        day,
        parts: computationalParts,
        puzzle: puzzle.articles.slice(0, computationalParts),
        solution: toPublish.solution,
        feedback,
      }, timeout);
      const merged = {
        solution: toPublish.solution,
        tests: generated.tests,
        explanation: generated.explanation,
        ...(toPublish._meta ? { _meta: toPublish._meta } : {}),
        ...(generated._meta ? { _finalizeMeta: generated._meta } : {}),
      };
      await saveArtifacts(work, merged);
      await verifyAllParts({ work, input, computationalParts, answers: puzzle.answers, verifyImpl, signal });
      state.artifacts = merged;
      await save();
      return merged;
    } catch (error) {
      signal?.throwIfAborted();
      feedback = error.message;
      output.warn(`Finalization attempt failed: ${error.message.slice(0, 400)}`);
    }
  }
  throw new Error(`Day ${day}: failed to finalize tests and explanation after accepted submission.`);
}

async function reconcileSubmission({
  result, part, p, state, puzzle, dir, year, day, local,
  cooldownCache, client, save, onEvent, finale, computationalParts,
}) {
  p.feedback = result.text;
  if (result.status === 'correct') {
    p.correct = true;
    p.verification = local ? 'accepted_answer_comparison' : 'aoc_submission';
    delete p.inflight;
    await save();
    onEvent('puzzle_request_started', { year, day });
    const nextPuzzle = await client.puzzle(year, day);
    onEvent('puzzle_received', { year, day });
    if (nextPuzzle.eventYear !== undefined && nextPuzzle.eventYear !== year) {
      throw new Error('Completion page belongs to a different event year.');
    }
    await jsonWrite(path.join(dir, 'puzzle.json'), nextPuzzle);
    if (!nextPuzzle.complete && nextPuzzle.answers[part - 1] !== p.candidate) {
      throw new Error('Accepted response not reflected on puzzle page; stopped.');
    }
    let nextFinale = finale;
    let nextParts = computationalParts;
    if (!nextFinale && isFinalPuzzle(nextPuzzle, year, day)) {
      nextFinale = true;
      nextParts = 1;
    }
    output.success(`Day ${day} part ${part}: ${local ? 'matched the accepted answer locally; no POST' : 'AoC acceptance confirmed'}.`);
    return { puzzle: nextPuzzle, finale: nextFinale, computationalParts: nextParts };
  }
  if (result.status === 'event_complete') {
    if (result.eventYear !== year) throw new Error('Completion response belongs to a different event year.');
    p.correct = true;
    p.verification = 'aoc_event_completion';
    delete p.inflight;
    await save();
    onEvent('puzzle_request_started', { year, day });
    const refreshed = await client.puzzle(year, day);
    onEvent('puzzle_received', { year, day });
    if (refreshed.eventYear !== undefined && refreshed.eventYear !== year) {
      throw new Error('Completion page belongs to a different event year.');
    }
    const isFinale = canBeFinalDay(year, day) && refreshed.answers.length <= 1;
    let nextFinale = finale;
    let nextParts = computationalParts;
    if (isFinale) {
      nextFinale = true;
      nextParts = 1;
      recordFinalStar(state, true, 'aoc_submission_congratulations');
      await save();
    }
    const hadStoredAnswers = puzzle.answers.length > 0;
    const preserved = isFinale
      ? (hadStoredAnswers ? puzzle.answers.slice(0, 1) : (part === 1 ? [p.candidate] : []))
      : [...puzzle.answers.slice(0, part - 1), p.candidate];
    const answerSource = hadStoredAnswers && isFinale ? 'previous_authenticated_snapshot' : 'aoc_event_completion_submission';
    const { finalStar: _refreshedFinalStar, ...rest } = refreshed;
    const nextPuzzle = {
      ...rest,
      complete: true,
      ...(isFinale ? { finalStar: true } : {}),
      eventYear: refreshed.eventYear ?? year,
      ...(!refreshed.answers.length && preserved.length ? { answers: preserved, acceptedAnswerSource: answerSource } : {}),
    };
    await jsonWrite(path.join(dir, 'puzzle.json'), nextPuzzle);
    output.success(`Day ${day}: AoC confirmed completion of all puzzles for ${year}.`);
    return { puzzle: nextPuzzle, finale: nextFinale, computationalParts: nextParts };
  }
  if (['wrong', 'cooldown'].includes(result.status)) {
    delete p.inflight;
    if (result.status === 'wrong') p.wrong.push(p.candidate);
    state.cooldownUntil = Date.now() + result.wait * 1000;
    await jsonWrite(path.join(cooldownCache, 'cooldown.json'), { until: state.cooldownUntil });
    await save();
    throw new Error(`AoC ${result.status}; paused until ${new Date(state.cooldownUntil).toISOString()}.`);
  }
  await save();
  throw new Error('Ambiguous AoC response; stopped. Rerun to reconcile online completion; never blindly retry.');
}

async function publishCompletedDay({
  root, work, year, day, commit, finale, preferExistingFinale, computationalParts,
  puzzle, state, save, requireInput, attempts, timeout, signal, generateImpl, verifyImpl, publishImpl,
}) {
  if (puzzle.answers.length < computationalParts) {
    throw new Error('Missing accepted answers for final code verification; nothing published.');
  }
  // Prefer the current published files over stale cached prose, but still verify
  // their code against online answers. Never replace later human edits from cache.
  const published = state.published || (finale && preferExistingFinale) ? await readPublishedArtifacts(root, year, day) : null;
  if (finale && state.artifacts && state.artifactPart === 2 && !published) {
    throw new Error('Legacy final-star solver artifacts require manual review. Supply reviewed Part 1-only files before publishing.');
  }
  if (!published && !state.artifacts) {
    output.info(`Day ${day}: already completed on AoC; no generated solution to publish.`);
    return;
  }
  let toPublish = published ?? state.artifacts;
  const input = await requireInput();
  if (!published && (typeof toPublish.tests !== 'string' || typeof toPublish.explanation !== 'string')) {
    toPublish = await finalizeDayArtifacts({
      work, input, year, day, computationalParts, puzzle, toPublish,
      attempts, timeout, signal, generateImpl, verifyImpl, state, save,
    });
  } else {
    await saveArtifacts(work, toPublish);
    await verifyAllParts({ work, input, computationalParts, answers: puzzle.answers, verifyImpl, signal });
  }
  signal?.throwIfAborted();
  await publishImpl(root, year, day, work, commit, { signal });
  signal?.throwIfAborted();
  state.published = true;
  await save();
  output.success(`Day ${day}: published JavaScript solution${commit ? ' and committed locally' : ''}.`);
}

export async function solveDay({
  root, cache, client, year, day, submit, commit, attempts, timeout, retryUncertain = false,
  generateImpl = generate, verifyImpl = verify, publishImpl = publish, completionEvidence = 'authenticated_puzzle_page',
  localValidation = () => false, cooldownCache = cache, preferExistingFinale = true, finalizeEvent = null,
  initialPuzzle = null, signal, onEvent = () => {},
}) {
  output.section(`${year} / Day ${day}`);
  const dir = dayCacheDir(cache, year, day);
  const work = path.join(dir, 'work');
  await mkdir(dir, { recursive: true });
  const stateFile = path.join(dir, 'state.json');
  const state = await jsonRead(stateFile, { parts: {} });
  const save = () => jsonWrite(stateFile, state);
  signal?.throwIfAborted();

  if (!initialPuzzle) onEvent('puzzle_request_started', { year, day });
  let puzzle = initialPuzzle ?? await client.puzzle(year, day);
  onEvent(initialPuzzle ? 'puzzle_reused' : 'puzzle_received', { year, day });
  let finale = isFinalPuzzle(puzzle, year, day);
  let computationalParts = finale ? 1 : 2;
  if (puzzle.eventYear !== undefined && puzzle.eventYear !== year) throw new Error('Completion page belongs to a different event year.');
  if (finale && puzzle.complete && !puzzle.answers.length) {
    const previous = await jsonRead(path.join(dir, 'puzzle.json'), null);
    if (!state.parts[1]?.correct || !previous?.answers?.[0] || previous.answers[0] !== state.parts[1].candidate) {
      throw new Error('Missing accepted answers for final code verification; cached snapshot preserved.');
    }
    puzzle = { ...puzzle, answers: previous.answers.slice(0, 1), acceptedAnswerSource: 'previous_authenticated_snapshot' };
  }
  await jsonWrite(path.join(dir, 'puzzle.json'), puzzle);

  const inputLoader = createInputLoader({ dir, client, year, day, signal, onEvent });
  try {
    for (let part = 1; part <= computationalParts; part++) {
      signal?.throwIfAborted();
      output.section(`Part ${part}`);
      const p = state.parts[part] ??= { attempts: 0, wrong: [] };
      if (puzzle.answers[part - 1] !== undefined || puzzle.complete) {
        p.correct = true;
        delete p.inflight;
        await save();
        output.info(`Day ${day} part ${part}: already complete; skipping generation and submission.`);
        continue;
      }
      // A pending POST in rebuild mode must not be bypassed by switching to normal mode.
      const rebuildDir = dayCacheDir(rebuildCacheDir(cache), year, day);
      const otherRun = rebuildDir === dir ? null : await jsonRead(path.join(rebuildDir, 'state.json'), null);
      if (otherRun?.parts?.[part]?.inflight) throw new Error('An uncertain rebuild submission exists. Reconcile it in --rebuild mode before continuing.');
      p.wrong = [...new Set([...(p.wrong ?? []), ...(otherRun?.parts?.[part]?.wrong ?? [])])];
      const retryPending = !!p.inflight && retryUncertain;
      if (p.inflight && !retryPending) throw new Error(`Day ${day} part ${part}: previous submission outcome uncertain. Check AoC manually; no automatic resubmission. See state.json.`);
      if (retryPending && (!submit || state.artifactPart !== part || !state.artifacts || !p.candidate || p.candidate !== p.inflight.answer || p.wrong.includes(p.candidate))) {
        throw new Error('Cannot retry uncertain submission: missing/mismatched/rejected saved candidate. State retained.');
      }
      const sharedCooldown = await jsonRead(path.join(cooldownCache, 'cooldown.json'), { until: 0 });
      const cooldownUntil = Math.max(state.cooldownUntil || 0, sharedCooldown.until);
      if (cooldownUntil > Date.now()) throw new Error(`AoC cooldown until ${new Date(cooldownUntil).toISOString()}. Rerun later.`);
      if (!puzzle.articles[part - 1]) {
        output.warn(`Day ${day}: next part unavailable or final-star special case; finish/check it on AoC manually.`);
        return;
      }
      let accepted = false;
      let reusable = state.pendingArtifacts?.part === part || (state.artifactPart === part && !!p.candidate && !p.wrong.includes(p.candidate));
      while (p.attempts < attempts || reusable) {
        signal?.throwIfAborted();
        const reuse = reusable;
        reusable = false;
        if (!reuse) p.attempts++;
        await save();
        output.run(`${year} day ${day} part ${part}: ${reuse ? 'revalidate saved candidate' : `Pi attempt ${p.attempts}/${attempts}`}`);
        try {
          inputLoader.startInput();
          const previous = state.artifacts ? { solution: state.artifacts.solution } : undefined;
          const rawArtifacts = reuse
            ? (state.pendingArtifacts?.part === part ? state.pendingArtifacts.artifacts : state.artifacts)
            : await generateImpl({ mode: 'solve', year, day, part, puzzle: puzzle.articles, previous, feedback: p.feedback, wrongAnswers: p.wrong }, timeout);
          const artifacts = typeof rawArtifacts?.tests === 'string' && typeof rawArtifacts?.explanation === 'string'
            ? rawArtifacts
            : { solution: rawArtifacts.solution, ...(rawArtifacts._meta ? { _meta: rawArtifacts._meta } : {}) };
          const hasFull = typeof artifacts.tests === 'string' && typeof artifacts.explanation === 'string';
          if (hasFull) await saveArtifacts(work, artifacts);
          else await saveSolution(work, artifacts.solution);
          state.pendingArtifacts = { part, artifacts };
          await save();
          const input = await inputLoader.requireInput();
          const answer = await verifyImpl(work, input, part, { runUnitTests: hasFull });
          // Reject regressions before sending any new answer.
          for (let earlier = 1; earlier < part; earlier++) {
            const expected = puzzle.answers[earlier - 1];
            if (expected !== undefined && await verifyImpl(work, input, earlier, { runUnitTests: false }) !== expected) {
              throw new Error(`Regression in part ${earlier}.`);
            }
          }
          if (p.wrong.includes(answer)) throw new Error('Generated a previously rejected answer.');
          if (retryPending && answer !== p.inflight.answer) throw new Error('Saved code no longer reproduces the pending answer; retry refused.');
          state.artifacts = artifacts;
          state.artifactPart = part;
          p.candidate = answer;
          delete state.pendingArtifacts;
          await save();
        } catch (e) {
          signal?.throwIfAborted();
          if (e.code === 'INPUT_UNAVAILABLE') throw e;
          delete state.pendingArtifacts;
          p.feedback = e.message;
          await save();
          output.warn(`Local generation/verification failed: ${e.message.slice(0, 400)}`);
          if (retryPending) throw e; // Never regenerate or clear uncertain state during explicit retry.
          continue;
        }
        signal?.throwIfAborted();
        const local = await localValidation(part);
        if (!submit && !local) {
          output.success(`Day ${day} part ${part}: locally verified. Candidate and artifacts saved.`);
          output.field('Cache', dir);
          output.info('No AoC submission or Git commit. Local verification does not mean AoC has accepted the answer.');
          return;
        }
        // Durable intent before POST. A crash or ambiguous reply requires manual reconciliation.
        if (retryPending) {
          (p.submissionHistory ??= []).push({ ...p.inflight, diagnostic: p.lastSubmissionError, resolution: 'operator-authorized retry after fresh online check and local revalidation' });
        }
        signal?.throwIfAborted();
        if (!local) p.inflight = { answer: p.candidate, at: new Date().toISOString() };
        await save();
        output.run(`${year} day ${day} part ${part}: ${local ? 'verifying against accepted answer locally; no POST' : 'submitting to AoC (POST; will not auto-retry)'}`);
        let result;
        try { result = await client.submit(year, day, part, p.candidate); }
        catch (error) {
          p.lastSubmissionError = error.diagnostic ?? { phase: 'submission', detail: 'Failed; outcome uncertain' };
          await save();
          throw error;
        }
        ({ puzzle, finale, computationalParts } = await reconcileSubmission({
          result, part, p, state, puzzle, dir, year, day, local,
          cooldownCache, client, save, onEvent, finale, computationalParts,
        }));
        accepted = true;
        break;
      }
      if (!accepted) throw new Error(`Day ${day} part ${part}: attempt limit reached. Increase --attempts explicitly to allow further work.`);
    }

    if (finale) {
      recordFinalStar(state, puzzle.complete, state.finalStar?.status === 'complete' ? state.finalStar.evidence : completionEvidence);
      await save();
      if (!puzzle.complete) {
        output.info(`Day ${day}: all computational parts complete. ${submit && finalizeEvent ? 'The workflow will automatically check and submit the final-star form.' : 'Final-star claiming is disabled in this run; use --submit to enable it.'}`);
      }
    }

    if (puzzle.complete || puzzle.answers.length >= computationalParts) {
      await publishCompletedDay({
        root, work, year, day, commit, finale, preferExistingFinale, computationalParts,
        puzzle, state, save, requireInput: inputLoader.requireInput, attempts, timeout,
        signal, generateImpl, verifyImpl, publishImpl,
      });
    }

    // Final-star claiming is a website action, never a model-generated Part 2.
    // Run after publication; the callback synchronizes normal and rebuild state.
    signal?.throwIfAborted();
    if (finale && submit && finalizeEvent) {
      const result = await finalizeEvent();
      signal?.throwIfAborted();
      if (result?.status === 'not_ready') {
        throw new Error('Computational solution is published, but no eligible final-star form is available. No claim POST was sent.');
      }
    }
  } finally {
    // Do not release the CLI lock while a background input write is still active.
    await inputLoader.settle();
  }
}
