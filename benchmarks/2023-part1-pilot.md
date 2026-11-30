# Astra 6.2 / high: Initial Offline Pilot

Run date: 2026-11-30. Protocol: `2023-part1-pilot-v1`.

This report has been translated into English without changing measurements. The historical worker requested explanations in Chinese; current workers require English. Original private artifacts remain unchanged, and new runs require a new protocol after this prompt change.

## Results

| Year | Day | Part | Single generation, tests, and real-input comparison | Total time |
| --- | --- | --- | --- | --- |
| 2023 | 1 | 1 | Passed | 30.3 s |
| 2023 | 5 | 1 | Passed | 32.1 s |
| 2023 | 12 | 1 | Passed | 31.5 s |
| 2023 | 17 | 1 | Passed | 31.8 s |
| 2023 | 23 | 1 | Passed | 41.0 s |
| 2023 | 24 | 1 | Passed | 59.3 s |

- Observed pass rate: **6/6 (100%)**, not an estimate of accuracy across all AoC puzzles.
- Total 226.1 seconds; mean 37.7 seconds, excluding dataset downloads.
- SDK-reported usage: 19,135 tokens, summing each request's `totalTokens`.
- Catalog-price estimate: **US$0.4761**, with `totalFromProvider=false`; **not an actual Copilot bill**.
- The numerical Wilson 95% interval for 6/6 is approximately 61.0%-100%. These nonrandom, same-year cases do not support treating that interval as valid population inference.

## What was measured

- Pi SDK `@earendil-works/pi-coding-agent@1.6.0`.
- Provider `github-copilot`, model `gpt-6.2-astra`, thinking `high`.
- Independent sessions, one generation opportunity per case, no answer-feedback repairs, additional knowledge, skills, or external tools.
- **`tools=[]`: this measured tool-free generation in the automation pipeline, not a full Pi agent with read/write/bash self-testing.** The latter's accuracy was not measured by this experiment.
- The model received the official public Part 1 statement and a fixed JavaScript artifact contract. It did not receive personal input, expected answers, reference code, or the reference repository URL.
- The host ran generated tests and then supplied the hidden real input to the generated code, comparing its output exactly with the frozen expected answer.
- Test failures, runtime failures, and mismatches would count as unsuccessful attempts. None occurred; no human repairs or best-of-multiple selection were used.
- No AoC answer submissions or commits in this repository were made during the benchmark.

## Dataset and provenance

Reference repository: [fornwall/advent-of-code](https://github.com/fornwall/advent-of-code/tree/b5d0e7174867376590824db91057aac21f11f8f4).

Pinned commit: `b5d0e7174867376590824db91057aac21f11f8f4`.

- Input: `crates/core/src/year2023/dayXX_input.txt`.
- Expected answer: the same commit's corresponding `.rs` assertion, `test_part_one_no_allocations!(real_input => ...)`.
- Statement: the first `article.day-desc` from `https://adventofcode.com/2023/day/DAY`.
- Success means **matching repository assertions**, not receiving a fresh AoC verdict. The reference implementation was not executed or independently cross-checked against a second source in this run.
- Third-party code, statements, and inputs remain in ignored `.aoc/benchmark/` storage, not in public reports or a knowledge base. Public accessibility does not imply unrestricted redistribution rights.

Days 1, 5, 12, 17, 23, and 24 were selected before inference to cover parsing, mapping, combinatorial counting, constrained routing, path search, and geometry. This is a manually chosen coverage pilot, **not a random sample**.

## Local inspection

```sh
node automation/pi-worker.js --check
node automation/benchmark.js
```

The runner reuses results in `.aoc/benchmark/2023-part1-pilot-v1/`; repeated execution is not a new experiment. Recorded failures or interruptions are not silently rerun. Use a new protocol and result directory for a fresh experiment, especially after changing prompts or artifact policy.

`manifest.json` stores pinned source URLs and input/statement/reference SHA-256 hashes. Each case has the actual `prompt-task.json`, artifacts, tests, and `result.json`. `report.json` records effective model, effort, usage, and results. This private directory contains third-party statements and inputs and should not be uploaded.

## Why no knowledge base was added

With no baseline failures, these six cases cannot demonstrate a knowledge-base benefit. Summarizing their reference solutions and then retesting the same cases would measure reference-assisted performance, not an improvement in the unassisted baseline.

Recommended next steps:

1. Expand across years, early/middle/late days, and both parts, ideally 50-100 parts. Keep timeout, format, test, and answer failures distinct. Obtain complete Part 2 statements rather than reconstructing them from memory.
2. Report tool-free generation, restricted self-testing, and bounded repair protocols separately.
3. Derive reusable knowledge from development failures and evaluate on a separate frozen holdout set.
4. Consider JavaScript BigInt/bitwise pitfalls, state design, invariants, complexity control, and testing strategies. Record sources, licenses, versions, and scope; exclude holdout-specific answers or copied implementations.
5. Fix model, effort, tasks, timeouts, and repair budgets for comparisons. Record both gains and regressions; do not drop API errors or report only successful reruns.

## Limitations

- Six Part 1 cases do not represent Part 2, full-year autonomous completion, or other models.
- Public historical problems and solutions may have appeared in pretraining. Runtime reference isolation does not eliminate training contamination.
- One real input per case does not prove correctness on all valid inputs. Original randomized or metamorphic tests could provide additional evidence.
- Generated tests supplement, but do not replace, hidden-input answer comparison.
- Neither a knowledge-base benefit nor the success rate of a full tool-enabled Pi agent was established.
