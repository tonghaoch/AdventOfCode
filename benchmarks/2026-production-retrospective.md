# Advent of Code 2026: Production Retrospective

## Scope and evidence

This retrospective records the completed Advent of Code 2026 account run. The event contains 12 days and 23 computational parts; Day 12's second star is an event-completion action rather than a second algorithmic puzzle.

Evidence comes from local cached task state, saved authenticated puzzle snapshots, timing logs under `.aoc/<account>/timings/`, published repository files, Git history, and a fresh local re-execution of all 23 computational parts against their cached real inputs. No authenticated online request was made during this retrospective.

## Results

- All **23 computational parts** reproduced their cached accepted answers on fresh local execution against their real inputs.
- Across all 12 days, local state recorded **26 computational generation attempts** and **0 wrong answers** (`1/0` on most parts; `2/0` on Day 3 Part 1, Day 7 Part 2, and Day 12 Part 1 due to local validation/retry before submission). These counters reflect application-level attempts, not provider-level HTTP retries.
- All **45 published unit tests** across `2026/Day01` through `2026/Day12` pass locally (`node --test "2026/Day*/solution.test.js"`).
- Aggregate metrics from `automation/report-year.js` across retained state snapshots and timing logs:
  - **Completed / published days:** 12 / 12 (Day 12 final star: `complete`, evidence: `stored_submission_response`).
  - **Median recorded solve duration:** 26.2s (Days 8–11 speed-solve finalization median: 28.7s).
  - **Median first-stream TTFB:** 9.9s (across days with timing logs).
  - **Recorded snapshot token usage:** 82,999 total tokens (`cacheRead: 0`, `cacheWrite: 53,746`, estimated cost ~$1.61 across retained final-artifact snapshots).
- All 12 days have individual English commits pushed to `origin/master`, verified by `automation/audit-year.js` (`committedDays: 12`, `remoteMatchingDays: 12`, `pendingSubmissions: 0`).

This is observed performance on one account's inputs, not a guarantee of general accuracy or unattended operation.

## What worked

- Speed-solve mode (introduced mid-event from Day 8 onward) deferred unit tests and documentation until after AoC accepted both answers, reducing submission latency while still verifying tests before publishing.
- Overlapping background input download with model inference and prewarming Pi ahead of release kept release-time overhead bounded.
- Strict regression checking before Part 2 submission, explicit non-automatic POST retries, and English-only artifact guards prevented broken or policy-violating commits.
- Local read-only audit (`audit-year.js`) and reporting (`report-year.js`) made end-of-year verification straightforward without touching credentials or answers.

## Failures and fixes implemented afterward

### 1. Hardcoded final-day schedule did not cover 2026

During the live Day 12 run, `finale.js` only had explicit metadata for 2015–2024 (Day 25) and 2025 (Day 12). As a result, Day 12 was initially treated as a 2-part computational day, generating a synthetic `0` Part 2 branch, receiving AoC's 2026 congratulations page on Part 2, and stopping before publication with `finalStar` unset.

**Fix:** Final-day handling now keeps fixed metadata only for historical years (2015–2025) and detects future-year finales dynamically from authenticated AoC page signals (non-editable level-2 claim form, awaiting-stars Part 2 page with no `<main>` form, single-answer completion, or matching-year event congratulations) across solving, claiming, rebuilding, offline recovery, and auditing. `solver.js` also handles `event_complete` submission verdicts directly with year and two-part guards. Day 12 was then cleaned up into a readable Part 1-only solution with explicit Part 2 rejection (`RangeError`), verified via offline `recover-final.js`, and published.

### 2. Zero prompt-cache reuse across same-day turns

Inspecting 2026 usage logs showed `cacheRead: 0` on every single day, with Part 2 and `finalize` re-writing 2,000–6,700 tokens from scratch because each turn opened a brand-new session with a changed prompt prefix.

**Fix:** `pi-worker.js` now reuses a single in-memory session across turns within the same `year-day` (switching `thinkingLevel` in place via `session.setThinkingLevel()` and sending incremental follow-up payloads for Part 2 and `finalize`), while strictly disposing sessions across different days and falling back to a fresh cold-start session with the full task payload on any error, timeout, or resume.

### 3. Minified speed-solve code and operational ergonomics

Speed-solve occasionally produced heavily minified code (for example Day 12's initial draft) that `finalize` was forbidden from reformatting. In addition, JSON parsing was fragile around extra model prose, execution timeouts lacked stage context, and `.aoc/run.lock` handling was duplicated.

**Fix:** Added explicit formatting guidance to the solve prompt, introduced `extractJsonObject()` for prose-wrapped model output, added stage-specific timeout diagnostics (`runTests` vs `runSolution`), unified run-lock handling with PID liveness diagnostics (`withRunLock`), added validated `PI_AOC_*` environment overrides, and added `automation/report-year.js` for read-only year summaries.

## Verification commands

```sh
npm run test:all
npm run audit -- --cache .aoc/ACCOUNT_HASH --year 2026
npm run report -- --cache .aoc/ACCOUNT_HASH --year 2026
```

## Measurement limitations

- `state.json` retains usage metadata primarily for the final accepted artifact and finalization turn, not every intermediate retry. Reported token and cost totals are therefore lower bounds for days with retries (Days 3, 7, and 12).
- Days 1–7 ran before speed-solve deferred finalization, so `finalizeMs` is only populated from Day 8 onward.
- Timing logs reflect local process clocks and include waiting/human-launch offsets on non-`--wait` runs (Days 9–12 were launched after release).
- Same-day session reuse was implemented after the 2026 run completed and will be measured on future events.
