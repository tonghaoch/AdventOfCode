# AoC + Pi Automation (JavaScript)

Requires Node.js 24.11+ and existing Pi authentication. The project pins **GitHub Copilot / GPT-6.2 Astra** in `automation/settings.js` (`medium` for Part 1 and post-submission finalization, `high` for Part 2). Solving runs in speed-solve mode by default: only `solution.js` is generated before submission, and `solution.test.js` plus `README.md` are generated and verified after all computational parts are accepted. It stops if that model is unavailable rather than silently falling back, and does not change global Pi settings. Solutions use JavaScript ESM. Legacy Go code was retired for the 2024 rebuild and remains available in Git history.

> AoC discourages AI-assisted solving. This tool is intended for agent experiments on historical puzzles. Respect private leaderboard rules and do not redistribute puzzle statements or personal inputs. See https://adventofcode.com/about.

## Installation and credentials

```sh
npm ci --ignore-scripts
npm test
node automation/pi-worker.js --check  # Initialize the SDK without an inference request
npm run aoc -- --help
```

Authenticate GitHub Copilot in Pi and confirm access to `gpt-6.2-astra`. The SDK explicitly selects the project model and per-part effort (`medium` for Part 1 / finalization, `high` for Part 2) within the same reused worker process; production solving does not load user/project extensions, skills, or shell tools.

Run the interactive credential wizard in your terminal:

```sh
npm run aoc -- setup
# npm run aoc setup also works; use -- before command options.
npm run aoc -- doctor --year 2024 --day 1
```

The wizard explains where to find your AoC `session` cookie (browser developer tools > Application/Storage > Cookies > https://adventofcode.com), hides cookie input, asks for a User-Agent with contact URL/email, and offers to configure this repository's Git author identity. It requires final confirmation before writing credentials or Git configuration. It does not contact AoC, submit answers, invoke Pi, or change system environment variables. `doctor` separately checks login with a read-only authenticated request.

In PowerShell or another interactive terminal, answer each prompt separately:

1. **AoC session cookie:** paste only the cookie value, without `session=`, then press Enter. No characters or asterisks appear while typing or pasting; this is intentional, not a hang.
2. **User-Agent:** enter a printable ASCII tool identity with a contact URL/email, for example `github.com/YOUR_NAME/AdventOfCode (contact: YOU@example.com)`. This input is visible.
3. **Git identity:** press Enter or answer `y` to configure the repository's author name and email, or answer `n` to skip this step.
4. **Save confirmation:** answer `y` or `yes` to save. Enter alone declines. Pressing Ctrl+C before confirmation cancels without changing saved credentials or Git configuration.

The wizard keeps one readline interface open throughout the interaction, preserves visible prompt labels during editing and pasting, and restores the terminal mode when it exits. `Setup cancelled` indicates declined confirmation or interrupted/closed input, not an invalid email; rerun the wizard to try again. Do not pipe a cookie into setup or paste multiple answers at once. For non-interactive use, supply the environment variables below instead.

The Git step displays the effective `user.name` and `user.email` (including inherited global defaults), then lets you enter replacements or press Enter to keep current values. Accepting writes both fields with `git config --local` for **this repository only**; global settings and existing commits are unchanged. Answer `n` to skip the Git step. The author name is a commit display name, not necessarily your GitHub username, and the email becomes part of future commits; you can use your GitHub-provided noreply email for privacy. Git author identity does not authenticate GitHub or Pi. Explicit `GIT_AUTHOR_*` / `GIT_COMMITTER_*` environment variables can still override Git's configured identity when committing.

Credentials are stored as **plaintext** in Git-ignored `.aoc/credentials.json`, not an encrypted secret vault. Files are created with POSIX mode `0600`; Windows users should restrict the directory's ACLs to their account. Do not share or back up this file to public storage. Rerun setup to rotate credentials; Enter keeps an existing saved field, and declining confirmation or cancelling leaves the file unchanged. Delete only `.aoc/credentials.json` to remove saved credentials without deleting puzzle caches. Setup requires an interactive terminal.

Alternatively, supply credentials through environment variables, preferably from a local secret manager. The tool needs only the **value** of the AoC session cookie, not your GitHub password. Do not paste credentials into chat, source files, or shell history.

| Variable | Meaning |
| --- | --- |
| `AOC_SESSION` | AoC session cookie value, without `session=` |
| `AOC_USER_AGENT` | Tool identity and contact information, such as `github.com/MichaelCTH/AdventOfCode (contact: YOUR_EMAIL)` |

`solve` and `doctor` automatically read the saved configuration from this repository's `.aoc/credentials.json`; an explicitly set environment variable overrides its corresponding saved field. Unset stale environment variables to use newly saved values. The tool does **not** load `.env` automatically. Saved credentials are not passed to Pi, and `AOC_*` variables are removed from the Pi subprocess environment. Changing the cookie selects a new cache namespace to prevent mixing inputs and answers between accounts. Pi provider authentication remains separate and unchanged.

## Console output

All human-facing automation output shares `automation/output.js`: setup and Git prompts, help, solve/rebuild, release waiting, timing, final-star claims, recovery, dataset preparation, evaluation progress, SDK readiness, and CLI errors. No extra dependency is required.

- **Structure:** command titles, stage headings, aligned fields, and indented continuation lines. Interactive output wraps prose to the terminal width (up to 100 columns); long paths and commands are not truncated.
- **Status:** cyan `[INFO]` / `[RUN]`, green `[OK]`, yellow `[WARN]`, and red `[ERROR]`. Only labels and headings use accent colors; ordinary text keeps the terminal's default foreground. `[TIMING]` details are dimmed but remain present.
- **Meaning:** status labels always remain visible without color. Receiving a cookie does not verify login, and local solution verification does not imply AoC acceptance. Submissions, accepted-answer comparisons, and local Git commits are identified separately.
- **Interaction:** no spinners, screen clearing, or cursor-moving log updates. Setup retains its single readline interface; only its prompt styling changes. Cookie input remains hidden, including during editing and pasting.
- **Color control:** each stream is checked separately. Redirected streams, `NO_COLOR` (even an empty value), and `TERM=dumb` disable color. `FORCE_COLOR` does not override these safeguards.
- **Streams:** warnings and errors go to stderr, except setup keeps its interactive messages on the prompt stream. Doctor and standalone benchmark/evaluation progress also go to stderr so their stdout remains a plain JSON report. Standalone `audit-year.js` emits plain JSON; the solve batch audit includes an unchanged JSON block among its human-readable logs. Worker JSON/IPC, persisted timing data, and evaluation records are not decorated.

Preview all presentation states without reading credentials, contacting AoC, invoking a model, or changing settings:

```sh
node automation/preview-output.js
```

PowerShell examples (JSON export uses the direct Node command to avoid npm's script banner):

```powershell
# Temporarily disable color in this terminal.
$env:NO_COLOR = '1'
npm run aoc -- --help
Remove-Item Env:NO_COLOR

# JSON report on stdout; progress/errors remain visible on stderr.
node automation/cli.js doctor --year 2024 --day 1 > doctor.json
```

Treat exported reports as local data; do not commit them. Formatting changes do not rewrite frozen evaluation results or weaken fingerprint checks. Because the evaluation driver is fingerprinted, an older ledger may require a new experiment protocol ID after a code update; never alter the historical ledger to bypass that check.

## Usage

```sh
# Download, generate, and validate locally without submitting
npm run aoc -- solve --year 2024 --day 12

# Revalidate a cached candidate, submit, and commit completed solution files locally
npm run aoc -- solve --year 2024 --day 12 --submit --commit

# Visit released days sequentially, skipping accepted parts and recovering unfinished work
npm run aoc -- solve --year 2024 --pending --submit --commit

# Explicitly increase cumulative attempts and the per-Pi-call timeout
npm run aoc -- solve --year 2024 --day 12 --attempts 5 --timeout 900
```

- `--submit` authorizes real answer submissions and automatic final-star claiming. Without it, no final-star form is submitted.
- `--commit` requires either `--submit` or `--rebuild`, plus a clean Git worktree. It does not commit the automation tool itself or push. Review and commit tool changes separately first.
- Without `--commit`, generated artifacts are still copied into the solution directory once AoC confirms the day is complete, but no commit is created.
- Defaults: three cumulative Pi attempts per part, 600 seconds per call, and 30 seconds each for tests and solution execution. Batch mode stops at the first failure.
- Wrong answers pause execution until the stored account-wide cooldown expires. Switching days does not bypass it.
- Final-star actions are separate from computational parts. Known historical finales (2015-2024 Day 25 and 2025 Day 12) and future-year finales detected dynamically from authenticated AoC page signals (non-editable level-2 claim form, awaiting-stars Part 2 page, single-answer completion, or matching-year event congratulations) generate only Part 1. After its solution is verified and published, the existing workflow automatically checks and submits the final-star form when `--submit` is enabled. No extra command or routine human click is needed. Future event lengths are never guessed from the latest released day.

## Waiting for a scheduled release

Use `--wait` with one day in the existing solve workflow:

```sh
npm run aoc -- solve --year 2026 --day 1 --wait --submit --commit
```

AoC releases puzzles at **00:00 EST (UTC-5)** on December's matching day: **05:00 UTC**, or **13:00 in Beijing (UTC+8)**. Scheduling uses `Date.UTC`, not the computer's local timezone or an EDT offset. See the [official unlock-time FAQ](https://adventofcode.com/about#faq_unlocktime).

- At T-120 seconds, start a credential-isolated Pi process, load the SDK/model configuration, resolve or refresh provider credentials, and create an empty in-memory session. Prewarming never sends a model prompt; inference is disabled until a puzzle task is dispatched. Initialization has a separate 90-second limit, retries bounded transient prewarm failures before release, and fails explicitly rather than switching models.
- Start the first direct request to `https://adventofcode.com/YEAR/day/DAY` at T+1 second. There is no calendar preflight. The authenticated, parsed statement is passed into solving rather than downloaded again.
- A start after T+1 initializes Pi concurrently with an immediate direct GET. A slow prewarm does not postpone that GET, but readiness is required before dispatching the task. This cannot guarantee zero-latency provider processing at release: network transfer, safety checks, and provider queueing still take time.
- Only HTTP 404 from the direct release probe permits retries. Request starts normally target T+1, T+3, T+5, T+7 and T+9 seconds, with at most five probes and the existing two-minute outer grace limit. The two-second interval is measured from the preceding request's start, not from its response. A slow response is awaited fully; later starts may be delayed, without overlap or catch-up bursts. Late launches use their actual start times. If all five probes fail, the run stops rather than continuing to poll for the entire grace period. Historical missing days fail after one probe. Authentication failures, other HTTP errors (including 429), malformed pages and transport errors stop immediately.
- Known nonexistent dates are rejected before waiting, such as 2025 Day 13. For years without known day-count metadata, the program cannot prove the date exists in advance; it stops after bounded checks if the day never appears. Release waiting does not add final-day metadata for new events.
- Only `solve --day N --wait` is supported. It can also use `--rebuild`, but not `--pending`, whole-year rebuild without `--day`, or `doctor`. Existing year validation still applies: 2015 through the current UTC year.
- `--timeout` starts when a task is dispatched to ready Pi, not during prewarm or release waiting. The wait does not extend into repeated future daily releases.
- Sleep uses at most one-minute timers before prewarm, then one-second checks to notice startup failures promptly. This avoids Node timer overflow and rechecks wall-clock changes. Countdown messages remain hourly until the final hour, then approximately once per minute.
- The waiting phase holds no global run lock and writes no task checkpoint. It acquires the usual lock only after confirming release. If another solver is active then, it refuses to start a second solve. With `--commit`, a clean worktree is required both before waiting and immediately before solving.
- Ctrl+C cancels waiting or solving, aborts HTTP work, and terminates prepared/active Pi. Timer and HTTP cancellation wrappers are normalized to exit code 130. Cancellation is checked after final verification and before publication and each Git mutation. A filesystem or Git operation that already started can finish; copied or staged files remain for review rather than being rolled back. Ordinary cleanup releases the solve lock. The worker also exits if its parent disconnects. Rerun after reviewing any partial files; interrupted attempts are not silently replayed.

Keep the terminal and Node process running. **This does not wake a sleeping computer or restart a closed process.** After sleep, it rechecks the wall clock on resumption; it cannot guarantee execution at the original deadline. OS wake-up scheduling would require Windows Task Scheduler and suitable hardware/power settings, which this feature does not configure.

The AoC cookie must remain valid when the release check occurs. Login and connectivity are checked then, not by repeated pre-release requests. Tests use simulated clocks and mocked HTTP; implementation testing does not schedule real future model calls or submissions.

### Warm workers and overlapping input download

Production solve/rebuild reuses one Pi process per CLI run. SDK automatic provider-cache warming is disabled through a local settings-getter override, without changing global settings. The pinned SDK reads this option directly from global settings, so a generic merged-settings override is insufficient. SDK modules and model runtime stay loaded, and the worker reuses one in-memory session across turns within the same `year-day` (adjusting `thinkingLevel` in place for Part 1, Part 2, and finalization). Moving to another day disposes the prior session so different days never share context, and any failed, aborted, or resumed task falls back to a fresh session with the full task payload. Optional `PI_AOC_PROVIDER`, `PI_AOC_MODEL`, `PI_AOC_THINKING`, and `PI_AOC_PART2_THINKING` environment variables override defaults without modifying source files or global Pi settings. Ordinary non-waiting runs start this worker lazily when generation is needed. The standalone worker and offline benchmark entry points retain their one-shot interface.

As soon as a statement is available, generation starts without waiting for personal input. Input download proceeds concurrently with model inference, while a shared AoC request queue preserves serialized requests and the existing minimum interval. The input never goes to the model. Validation and submission still require a successfully loaded input.

If input acquisition fails after generation, `state.pendingArtifacts` retains the generated candidate without claiming it is correct. The run stops before submission. A subsequent run downloads the input again and validates the retained code without another model call. Invalid-code failures still use the normal bounded repair budget. Background input work settles before the solve lock is released.

### SDK automatic retry timing

Production Pi sessions use a fixed **2,000 ms agent-level error-retry delay**, rather than exponential 2/4/8-second waits. `SDK_RETRY_DELAY_MS` in `automation/settings.js` sets both `retry.baseDelayMs` and `retry.maxAgentDelayMs` through an in-memory SDK override. The pinned SDK caps its exponential calculation at that same value, so each scheduled retry waits two seconds.

Retry enablement and the maximum retry count remain inherited from Pi settings (normally enabled, with up to three retries). This is separate from the application's `--attempts` generation budget. Provider-specific retry policies, network/request timeouts, AoC request pacing, and AoC cooldowns are unchanged; two seconds is not an upper bound on service latency or server-directed throttling. Global Pi settings and installed dependency files are not modified. Restart an already-running CLI/worker to load the new project policy.

### Timing diagnostics

CLI runs print timing events and write a bounded, allowlisted event log under `.aoc/ACCOUNT_HASH/timings/`. Records include UTC timestamps and, for `--wait`, millisecond offsets relative to release:

- `prewarm_started`, `worker_start`, `worker_ready`
- `puzzle_request_started`, `puzzle_received`, `puzzle_reused`
- `task_dispatched`, `model_request_started`, `first_stream_event`
- `input_request_started`, `input_received` or `input_cached`, `run_finished`

`model_request_started` is the local SDK streaming-call boundary, not proof that the provider has received or begun reading the task. The first stream event is not necessarily the first visible answer token. No prompt text, puzzle/input content, cookies, or provider headers are copied into timing records. A cancelled wait can leave timing diagnostics, but not a task checkpoint or waiting-owned lock.

See [startup measurements and limits](../benchmarks/startup-latency.md). Historical benchmark results are not rerun or relabeled by this change.

## Rebuilding already-solved puzzles

Normal `--pending` mode skips accepted parts. Use `--rebuild` to write fresh JavaScript implementations even when the AoC account already has their stars:

```sh
# Validate one previously solved day locally; no live submissions
npm run aoc -- solve --year 2024 --day 1 --rebuild

# Rebuild the entire released year and commit each completed day
npm run aoc -- solve --year 2024 --rebuild --submit --commit

# Inspect a failed rebuild without submitting or changing state
npm run aoc -- doctor --year 2024 --day 1 --rebuild
```

- `--rebuild` may be used with one `--day`, or without it to cover all released days. It is mutually exclusive with `--pending`.
- An accepted part is generated again and compared locally with its accepted answer. It is **never intentionally reposted**. The oracle answer is withheld from the model, including mismatch feedback; previously generated artifacts from this rebuild are the only solution context supplied.
- An unaccepted part follows the normal testing/submission path. Without `--submit`, it stops after local validation. With `--submit`, it may submit after a fresh completion check. Part 2 is retrieved after Part 1 passes when it is not already available.
- Known final days still contain only one computational part. Rebuild does not invent a final-star answer.
- Work and checkpoints live in `.aoc/ACCOUNT_HASH/rebuild-v1/YEAR/DAY/`, isolated from normal-run artifacts. The input is downloaded for the current account and cached there; legacy inputs are not imported. Cooldown is shared at the account level.
- Repeating the command resumes this same rebuild, including saved candidates and cumulative attempt limits. It does not spend model calls regenerating completed rebuilds. A new independent rebuild would require a separately versioned run; do not delete checkpoints containing pending submissions.
- Pending submissions in the other mode block an unaccepted part until reconciled. For uncertain rebuild submissions, run doctor with `--rebuild`; an explicitly reviewed retry uses `--rebuild --day N --submit --retry-uncertain`.
- Before generation, existing publication files are snapshotted to private `original-files.json`. Only `solution.js`, `solution.test.js`, and `README.md` may be replaced, and only if unchanged since that snapshot (or already identical to the verified output). Concurrent edits and symlinks cause refusal. Original code is never sent to Pi.
- Automatic rebuild commits use `refactor(aoc): rebuild YEAR day XX in JavaScript`. No push is performed.
- Already-solved days can be rebuilt and committed with `--rebuild --commit` without allowing live submissions. Unsolved parts will pause until `--submit` is explicitly enabled.

For a rebuild audit, point the read-only audit command at the rebuild namespace:

```sh
git fetch origin
node automation/audit-year.js --cache .aoc/ACCOUNT_HASH/rebuild-v1 --year 2024
```

Legacy Go cleanup details and local backup provenance are documented in [2024/README.md](../2024/README.md). The cleanup does not change any 2025 solution.

## Artifact and language contract

```text
.aoc/
  run.lock
  <cookie-hash>/<year>/<day>/
    input.txt
    puzzle.json
    state.json
    work/                 # Local candidate artifacts and tests
<year>/DayXX/
  solution.js             # export function solve(input, part)
  solution.test.js        # node:test with original small test cases
  README.md               # Original explanation, complexity, and puzzle link
```

`solve(input, part)` may return a string, BigInt, or safe integer, synchronously or asynchronously. No filesystem access, networking, or third-party packages are allowed. The host supplies the real input through stdin; the model receives the statement, previous code, and failure feedback, not the personal input. Use BigInt when needed and render answers without an `n` suffix.

**All committed prose, comments, identifiers, test names, documentation, and commit messages must be in English.** Production and evaluation prompts enforce that contract. A CJK-script regression guard checks generated artifacts before saving and again before publication; it is not a general-purpose language detector. The automatic commit message is an English template.

Pi returns three fixed artifacts as JSON and cannot choose their paths. Tests should use original, hand-verifiable data. Publication happens only after online completion and final regression checks. Existing files with different contents are not overwritten.

For a day already marked as published, the runner prefers the current repository artifacts over stale cached prose, validates their language, and rechecks their code against online answers before publication. This preserves reviewed English translations and subsequent human edits without rewriting the historical model output in `.aoc`.

```sh
# Replace LOCAL_INPUT_PATH with your private input file
node --input-type=module -e "import {readFileSync} from 'node:fs'; import {solve} from './2024/Day12/solution.js'; console.log(String(await solve(readFileSync('LOCAL_INPUT_PATH','utf8'),1)))"
node --test 2024/Day12/solution.test.js
```

## Read-only network diagnosis

If you see `fetch failed`, do not delete `.aoc` or repeatedly submit. Run this in the terminal that has the credential variables:

```sh
npm run aoc -- doctor --year 2025 --day 1
```

`doctor` reads the authenticated puzzle page and local state. It does not call the model, download input, submit answers, modify state, or run Git. Its output excludes cookies, answers, and source code. A dirty worktree is allowed.

- `authenticatedGet: "ok"`: the authenticated GET succeeded.
- `onlineAcceptedParts`: parts accepted by the website.
- `pendingSubmission: true`: a previous POST has an uncertain outcome.
- `RESUME`: normal solve can recheck online completion and continue.
- `MANUAL_REVIEW`: a submission remains uncertain and is not confirmed online; do not blindly clear state or resubmit.

Transport errors show the method, puzzle route, request phase, and recognized codes such as `ECONNRESET`, `UND_ERR_CONNECT_TIMEOUT`, or certificate errors. Raw exception text, cookies, proxy credentials, and request bodies are not logged. Submission failures preserve `inflight` and record safe details in `lastSubmissionError`.

### Redirects and controlled recovery

The client manually checks redirects. HTTP 301/302/303 may convert an answer POST into a same-origin HTTPS GET. Cookies are never forwarded across origins, to HTTP, or to URLs containing credentials. HTTP 307/308 never trigger a replay of the answer POST. When a puzzle page is returned, success requires the authenticated page to contain the exact accepted candidate answer; otherwise the client stops for reconciliation.

After reviewing online state and the saved candidate, explicitly authorize one retry with:

```sh
npm run aoc -- solve --year 2025 --day 1 --submit --retry-uncertain
```

This is not the default behavior. The runner first checks whether the part is already accepted. Otherwise, it reruns the saved code and tests, requires the same candidate, rejects known wrong answers, respects cooldown, archives the previous submission record, and sends one new POST. It does not ask Pi to guess another answer. A further failure retains the new pending record and stops. Do not loop this command. It requires a single `--day` and cannot be combined with `--pending`.

**A successful GET now does not prove that a previous POST never reached the server.** Old errors recorded only as `fetch failed` cannot recover their missing cause after the fact. Never disable TLS certificate validation as a workaround.

Environment variables apply only to the current terminal and newly launched child processes. An already-running Pi cannot inherit a cookie set in another PowerShell window. Use `npm run aoc -- setup` for repository-local credentials that subsequent CLI invocations can read across terminals, or run doctor in the terminal containing your environment variables. Share doctor's safe output, not the session value.

## Recovery and Git safeguards

- Released day links determine the schedule; no fixed 25-day assumption. Login and accepted answers are checked, and Part 2 is fetched after Part 1 passes.
- Inputs are cached. The shared AoC client serializes independently initiated requests with a default two-second start-to-start interval, configured by `AOC_REQUEST_INTERVAL_MS` in `automation/settings.js`. This is an application default, not an asserted official minimum. Same-origin redirect chains retain their existing handling. Server-directed cooldowns take precedence, HTTP errors stop execution, and answer POST is never automatically retried. Historical offline dataset scripts retain their separate conservative download delays.
- `inflight` is persisted **before** POST. After a timeout, crash, or unknown response, online completion is checked before proceeding.
- If a pending record remains unaccepted, review the website. If an answer was rejected, back up `state.json` and record it in the part's `wrong` list before deliberately resolving the pending record. Do not delete all state to retry.
- Attempt counts survive restarts. Explicitly increase `--attempts` (maximum 20) to allow more work. Cached candidates are revalidated.
- `.aoc/run.lock` prevents concurrent runs. After a crash, confirm the old process has exited before removing a stale lock.
- Git stages only `solution.js`, `solution.test.js`, and `README.md`, never `git add .`. Automatic commits disable hooks and do not push. If a commit fails after copying files, they remain for review; user changes are not automatically removed or rolled back.
- Already-solved days with no generated artifacts are skipped rather than given fabricated solutions or empty commits.

## Automatic final-star claiming

Final-star claiming is built into both `solve` and `--rebuild`. Keep using the same commands:

```sh
npm run aoc -- solve --year 2024 --pending --submit --commit
npm run aoc -- solve --year 2024 --rebuild --submit --commit
```

On the final day, after the computational solution is verified and published, the host:

1. Fetches the full authenticated final-day page, including forms outside the statement articles.
2. Skips POST if the final star is already claimed, while synchronizing cached completion in normal and existing rebuild runs.
3. Otherwise requires Part 1 acceptance and exactly one supported final-star form with hidden `level=2`, one enabled submit button, and a POST action pointing to the exact same-origin HTTPS final-day answer endpoint.
4. Copies the form's hidden fields and named submit-button value verbatim. It does **not** invent an answer such as `0`, call the model, or fill an editable answer field. If the page provides no `answer` field, none is sent.
5. Saves a durable pending record, submits the form once using the existing redirect-safe client, and performs a fresh authenticated GET to verify completion.

A successful button submission alone is not considered proof of completion. Confirmation is required. Hidden field values are not logged or persisted; `.aoc/ACCOUNT_HASH/YEAR/DAY/final-claim.json` stores status, timestamps, a form hash, and safe diagnostics. This ledger is shared between normal and rebuild modes and is included in doctor/audit pending counts.

Without `--submit`, the existing workflow never invokes the claim action. A missing form, unmet conditions, unexpected form structure, cooldown, or ambiguous network outcome pauses completion rather than guessing or repeatedly clicking. Unknown pending claims are reconciled by reading the website first. After deliberate review, the existing `--retry-uncertain` option on a single final day authorizes one new attempt using freshly parsed form fields; it does not replay old tokens.

```sh
# Only after reviewing an uncertain final-star request
npm run aoc -- solve --year 2024 --day 25 --submit --retry-uncertain
```

This feature was tested with mocked authenticated pages and submit responses, including both existing solve flows. No live final-star action was performed during implementation.

## Final-star recovery and year-end audit

Historical final-day metadata lives in `automation/finale.js`, while future-year finales are detected dynamically from authenticated AoC page signals and cached state; the latest released day is never assumed to be the finale. The parser recognizes event-wide congratulations separately from numeric answer acceptance, and checks the event year. Final-star status is stored in `state.finalStar`, not counted as a second computational problem. If a completion-only page omits Part 1's answer, the runner can retain matching accepted-answer evidence from the prior authenticated snapshot; otherwise it refuses publication rather than skipping verification.

For legacy runs that already received a successful final-star response but failed to recognize it, first review and install Part 1-only solution files, then recover from that stored response:

```sh
node automation/recover-final.js --cache .aoc/ACCOUNT_HASH --year 2025 --day 12
```

This explicit offline repair requires matching year-specific completion text and consistent Part 1 acceptance evidence. It backs up `state.json` and `puzzle.json`, archives any legacy final-star pending record, and revalidates the reviewed Part 1 code against the real input. Evidence is labeled `stored_submission_response`, not presented as a fresh online check. It performs no network request, model call, answer submission, or Git commit. Original model artifacts and feedback remain preserved. A lock prevents it from racing a normal solve run.

A clean worktree alone does not prove all solutions have been committed or pushed. Inspect all three layers with:

```sh
git fetch origin
node automation/audit-year.js --cache .aoc/ACCOUNT_HASH --year 2025
```

The audit is read-only and compares cached completion, required solution files, current file contents in `HEAD`, and the last-fetched `origin/master`. It reports missing days, pending submissions, local commits, remote content matches, and ahead/behind counts without exposing answers or cookies. It does not contact AoC or automatically fetch Git refs. Check `completionEvidence` to distinguish live-derived cached state from offline recovery.

To summarize per-day attempts, solve/finalization latency, TTFB, and token/cache metrics from local state and timing logs (also read-only, with no answers or credentials):

```sh
node automation/report-year.js --cache .aoc/ACCOUNT_HASH --year 2026
node automation/report-year.js --cache .aoc/ACCOUNT_HASH --year 2026 --json
```

See the [2025 production retrospective](../benchmarks/2025-production-retrospective.md) and [2026 production retrospective](../benchmarks/2026-production-retrospective.md) for completed production runs and their measurement limitations.

## Security boundaries and limitations

- Pi runs in a separate process without shell/filesystem tools or the AoC cookie. Its SDK still reads its normal model credentials.
- Generated code uses a minimal environment and Node permissions granting read access only to the problem workspace, not write, subprocess, or worker permissions.
- **Node permissions are not an OS sandbox or a network-isolation guarantee.** Use an additional container or low-privilege account for untrusted code. Container orchestration is not implemented.
- Model-generated tests do not prove correctness; AoC judging remains authoritative. Not every puzzle is guaranteed to be solved.
- Attempts, time, and output size are bounded, but there is **no hard dollar spending cap**.
- `.aoc` contains private data. Legacy Go files and their tracked input/example files were explicitly backed up and removed from the current tree for the 2024 rebuild. `.gitignore` alone does not untrack files, and old Git history still contains the original data.
- HTML parsing adapts to the website, not a stable official API. Unexpected structure causes a conservative stop.

## Offline evaluation

```sh
node automation/experiments/benchmark.js
```

The 2023 pilot uses six fixed Part 1 statements and paired GitHub inputs/assertions. No AoC cookie or answer submission is needed, and reference data is never sent to the model. See the [2023 report](../benchmarks/2023-part1-pilot.md).

### 2025 development and self-testing

```sh
node automation/experiments/dataset-2025.js
node automation/experiments/evaluate-2025.js
```

Whole-day splits and budgets are in `benchmarks/2025-protocol.json`. The runner does not execute holdout cases; unreviewed Part 2 statements remain blocked. The evaluation compares single generation with a restricted `self_test` agent, without changing the production worker's tool permissions.

The [development report](../benchmarks/2025-development-pilot.md) records the initial `2025-v2` dataset: 23 paired input/answer parts, 13 approved statements, and three tested development parts. A complete Day 10 Part 2 mirror was added in `2025-v3`, bringing approved statements to 14; see the [separate follow-up](../benchmarks/2025-day10-part2.md).

```sh
node automation/experiments/complete-day10.js
node automation/experiments/evaluate-2025.js --protocol benchmarks/2025-day10-part2-protocol.json
```

Historical reports are now documented in English, but their original measurements and private artifacts are unchanged. Those runs used the previous explanation-language prompt. The English-only policy changes the worker fingerprint: use a **new protocol ID** for new inference, never delete old ledgers to mix versions. Existing reports remain available for inspection.

## Tests

`npm test` uses mocked AoC clients and temporary Git repositories. It covers parsing, two-part workflows, submissions, recovery, cooldown, attempt limits, BigInt, empty-test rejection, filesystem permissions, language guards, and the Git file allowlist. It does not call models, submit real answers, or create commits in this repository. Use `npm run test:solutions` to verify every published `YYYY/DayXX/solution.test.js`, or `npm run test:all` to run both suites.

## Module overview

- **Production pipeline (`automation/`)**: `cli.js`, `solver.js`, `rebuild.js`, `aoc.js`, `wait.js`, `finale.js`, `final-claim.js`, `recover-final.js`, `doctor.js`, `audit-year.js`, `report-year.js`, `pi-runner.js`, `pi-worker.js`, `runtime.js`, `settings.js`, `worker-settings.js`, `credentials.js`, `setup.js`, `git-identity.js`, `output.js`, `timing.js`, `cancellation.js`, `network-error.js`, `preview-output.js`.
- **Offline evaluation & benchmarks (`automation/experiments/`)**: `benchmark.js`, `dataset-2025.js`, `complete-day10.js`, `evaluate-2025.js`, `evaluation-worker.js`, `selftest-tool.js`, `model-benchmark.js`, `model-benchmark-worker.js` (historical reports in `benchmarks/` remain frozen and cite their original paths).
