# Advent of Code 2025: Production Retrospective

## Scope and evidence

This retrospective concerns the actual account run, not the earlier offline pilots. The year contains 12 days and 23 computational parts; the final star is an event-completion action.

Evidence consists of local task state, saved website answers and final response text, generated solution files, Git history, and a fresh local execution of the solutions. No authenticated online request was made during this review or recovery. The saved final response explicitly congratulated the user on finishing every puzzle in Advent of Code 2025.

## Results

- All **23 computational parts** reproduced their cached accepted answers on their respective real inputs during review.
- Each computational part had **one recorded generation attempt**, with **zero recorded wrong answers**. These counters are not a complete log of provider-level HTTP requests.
- All **53 solution tests** passed during review. Day 12's synthetic final-token test was subsequently replaced with a check that non-computational Part 2 is rejected; the test count remains four for that day.
- Production used `github-copilot/gpt-6.2-astra` with `high` effort. The tool-free worker generated artifacts, while the host ran tests and submitted answers.
- Days 2-11 each had a separate local English commit. At the start of review, those ten commits had not been pushed; Day 12 existed only in ignored cache storage.

This is observed performance on this account's inputs, not a claim of general 100% accuracy or fully unattended operation. Day 1 required submission debugging and manual intervention. The public problems may have appeared in pretraining. The year also ceased to be an untouched holdout once production solving covered all its days.

## What worked

- Local tests and exact real-input execution before submission.
- Regression checks for previously accepted parts.
- Persistent uncertain-submission records and explicit rather than automatic POST retries.
- Per-day commits containing only code, tests, and original documentation.
- English artifact rules, with reviewed repository files preferred over stale cached prose.
- Credentials, statements, inputs, and raw responses kept outside Git.

## Failures and fixes

### 1. Submission redirects

An early client used `redirect: 'error'`, which could surface a redirect as an unhelpful `fetch failed`. Unauthenticated endpoint probes confirmed that the endpoint can return HTTP 303, but did not prove the original authenticated failure's exact cause.

The client now checks redirects manually, permits same-origin HTTPS GET after 301/302/303, prevents credential forwarding to other origins, and never automatically replays an answer POST for 307/308. Puzzle-page responses require an exact accepted-answer match. Safe diagnostics and explicit uncertain-submission recovery were added. The user subsequently confirmed successful submission through the corrected flow.

### 2. Final star misclassified as an algorithm task

The original runner saw a second statement article and treated it as a second computational part. Day 12 therefore accumulated two unnecessary generation attempts for the final-star action. Its final cached implementation returned a synthetic `0` token for Part 2.

Final-day metadata now explicitly separates the final star from computation. For supported historical schedules, only Part 1 is generated, tested, and submitted on the final day. The accepted Part 1 can be published without waiting for the ceremonial final star. The final star is claimed manually and recorded separately on a subsequent check.

### 3. Successful completion not recognized

The parser did not recognize the site's "You've finished every puzzle in Advent of Code 2025" wording. The final response was stored as feedback but classified as unknown, leaving `inflight` set and preventing Day 12 publication.

The parser now recognizes year-specific event completion separately from a normal correct-answer verdict. Offline recovery used the already-stored server response and matching Part 1 acceptance evidence; it did not resubmit an answer. Original state and puzzle snapshots were backed up, the legacy pending record was archived, and completion evidence is explicitly labeled `stored_submission_response`.

The reviewed Day 12 implementation retains its original Part 1 algorithm. Its synthetic Part 2 branch and description were removed; `solve(input, 2)` now throws. The historical model output remains in private state for traceability.

### 4. Clean worktree mistaken for complete publication

Ignored Day 12 artifacts were invisible to ordinary `git status`. Meanwhile, ten valid local commits were still absent from the remote.

`automation/audit-year.js` now distinguishes cached acceptance, file presence, current files committed in `HEAD`, and content matching the last-fetched `origin/master`. It reports the final star separately, plus pending submissions and branch ahead/behind counts. It never exposes answers or credentials and makes no network requests.

## Recovery and verification

```sh
# Only for an existing stored completion response, after reviewing Part 1-only files
node automation/recover-final.js --cache .aoc/ACCOUNT_HASH --year 2025 --day 12

npm test
node --test 2025/Day*/solution.test.js

git fetch origin
node automation/audit-year.js --cache .aoc/ACCOUNT_HASH --year 2025
```

Recovery is idempotent: it does not duplicate archived attempts or overwrite the original backup. A live completion-only page can reuse matching previously accepted Part 1 evidence rather than dropping the final regression check. Missing or wrong-year evidence causes a conservative stop.

## Remaining limitations

- Historical state retains mostly the latest artifact and its usage, not an append-only trace of every call. A trustworthy total cost, total generation duration, and complete reconstruction of intermediate failures cannot be derived retrospectively.
- A future improvement should add per-attempt events and explicit computational/final-star counters before claiming precise aggregate metrics.
- Node permissions are not a full OS sandbox or a network-isolation guarantee.
- Final-day metadata currently covers 2015-2025; review and extend it for future event schedules.
- The current evidence does not justify adding a knowledge base. The observed weaknesses were in protocol handling and publication bookkeeping, not recorded algorithm failures. Evaluate any future knowledge-assisted strategy on a new, genuinely held-out dataset.
