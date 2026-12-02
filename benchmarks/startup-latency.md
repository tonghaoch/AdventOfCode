# Release-to-Model Startup: Measurements and Optimization

## Goal and observable boundary

Prepare Pi before release, start the first puzzle GET at the scheduled EST midnight, and dispatch the statement as soon as the authenticated page is received and local safety checks finish. Personal input download must not gate model dispatch.

This does **not** promise that a remote model reads an unpublished statement at exactly 00:00:00.000. Network transfer, OS scheduling, Git/file checks, authentication, and provider queueing remain. The local SDK request timestamp is observable; the provider's internal start-of-reading time is not.

## Baseline measurements

Measurements used Node.js 24.11.0 on Windows with the configured `github-copilot/gpt-6.2-astra` model and `high` effort. No model prompt or AoC answer submission was sent. OS file caches were not cleared, so fresh-process measurements are not worst-case cold-boot measurements.

Five original-worker measurements recorded the time from process creation to the ready message:

| Run | Ready | Process exit |
| --- | --- | --- |
| 1 | 1,813 ms | 1,939 ms |
| 2 | 1,651 ms | 1,790 ms |
| 3 | 1,642 ms | 1,795 ms |
| 4 | 1,676 ms | 1,812 ms |
| 5 | 1,649 ms | 1,775 ms |

A separate three-run profile measured SDK import at 1,562-1,704 ms, model-runtime creation at 43-48 ms, model availability checks at 10-11 ms, and session creation at 9-10 ms. An earlier uninstrumented `--check` process took 18.3 seconds end to end; it did not capture readiness separately, so that entire outlier cannot be attributed to initialization.

Three unauthenticated public puzzle GETs, spaced politely, took approximately 1,459 ms, 319 ms, and 316 ms including the response body. Parsing took 41 ms, 12 ms, and 13 ms. These are ordinary-time samples, not authenticated-input or release-time service guarantees.

## Original critical path

For a newly released day without cached input:

1. Wait until release plus three seconds.
2. Fetch the year calendar.
3. Fetch the target statement, respecting the three-second request-start interval.
4. Fetch personal input, respecting that interval again.
5. Spawn Pi, import the SDK, initialize the session, then send the prompt.

When each network response fits within the interval, request starts occur roughly at T+3, T+6, and T+9 seconds. Add the final response and worker initialization before model dispatch. An approximately eleven-second delay was a code-path estimate, **not a recorded trace of the original Day 1 run**.

## Implemented changes

- `--wait` prepares an IPC Pi worker at T-60 seconds, with a 30-second startup bound and no inference prompt.
- At T+0, it requests the target puzzle URL directly. No calendar lookup, fixed release buffer, or second download of the same initial statement is required.
- A valid parsed statement is passed into normal or rebuild solving. Rebuild still keeps accepted answers out of model context.
- The host starts input acquisition and generation concurrently. A serialized AoC request queue retains request spacing; the model never receives personal input.
- Production reuses SDK modules and model runtime in one worker process, while disposing each completed task session and creating a fresh in-memory session for the next task.
- Cancellation and task timeouts terminate the worker. A later permitted retry may start a new process; the IPC layer does not silently replay a failed task.
- Generated artifacts survive an input download failure as unverified private state, allowing validation to resume without another inference request.
- Stage timing is logged locally without prompt/input content or credentials.

No dummy model inference was added to warm the provider. No unreleased puzzle request is sent before the scheduled timestamp. No actual release run or answer submission was performed while implementing this optimization.

## Prepared-worker smoke test

Three real SDK preparations measured during implementation using the prepared runner, including credential resolution/refresh but without dispatching a puzzle task:

| Run | Worker ready | Access already-ready worker | Inference events |
| --- | --- | --- | --- |
| 1 | 1,832 ms | 0.019 ms | 0 |
| 2 | 1,680 ms | 0.021 ms | 0 |
| 3 | 1,698 ms | 0.010 ms | 0 |

An earlier prepared-worker smoke run, before the explicit credential-resolution step was added, measured 15,649 ms for its first ready event and 1,742/1,702 ms for the next two. That observed readiness tail supports a 60-second preparation lead; it should not be hidden by quoting only the later warm-cache samples. The already-ready column measures retrieval of an existing ready worker, **not** prompt execution, provider receipt, or first-token latency. The optimization moves initialization off the critical path; it does not claim that cold SDK import itself became faster.

## Verification and follow-up

Simulated-clock tests cover exact T-60 preparation, no pre-release HTTP, a direct GET at T+0, late initialization concurrent with fetching, failed preparation, bounded 404 retries, clock changes, and cancellation. Pipeline tests hold input unresolved while generation starts, verify initial-page reuse in both modes, preserve candidates after download failure, and ensure AoC calls remain serialized. Fake-worker tests exercise reuse, task IDs, credential stripping, malformed results, crashes, timeout restart, and cancellation without provider calls.

For the next real release, inspect `.aoc/ACCOUNT_HASH/timings/` and compare `puzzle_received` with `model_request_started`. `worker_ready` should precede release when startup finishes within its budget. Measure actual post-release offsets before making an end-to-end speed claim; tests and smoke measurements are not substitutes for a real-release trace.
