# 2025 Development Pilot: Frozen Data and Restricted Self-testing

Protocol: `2025-dev-v1`. Dataset: `2025-v2`. Run date: 2026-11-30.

> Day 10 Part 2 was later recovered in a new dataset; see the [separate follow-up](2025-day10-part2.md). This report preserves the initial data status and results rather than rewriting historical blocked cases.

This report was translated into English without changing measurements. Historical workers requested Chinese explanations; current workers require English. Original private artifacts remain unchanged, and the prompt change requires a new protocol for fresh inference.

## Split fixed before inference

- Development: Days **1, 3, 5, 8, 10, 12**, totaling 11 computational parts.
- Holdout: Days **2, 4, 6, 7, 9, 11**, totaling 12 computational parts.
- Both parts of a day stay together. Day 12 Part 2 is a final-star condition, not a separate algorithm task.
- The initial pilot scheduled Days **1 and 10**, both parts, and both modes: eight evaluation units.
- The early/middle/late coverage split is manually selected, not random. **No holdout model evaluation was run, and holdout reference solutions were not analyzed or used to build knowledge.**

Configuration: [`2025-protocol.json`](2025-protocol.json). Public metadata: [`2025-data-index.json`](2025-data-index.json).

## Data quality

Inputs and expected answers were paired for **23/23** computational parts. That did not mean every part was ready to evaluate.

| Data | Source and status |
| --- | --- |
| Inputs and expected answers | fornwall/advent-of-code, commit `b5d0e7174867376590824db91057aac21f11f8f4`; matching daily input and Rust assertions |
| Part 1 statements | Official public pages at `https://adventofcode.com/2025/day/DAY`; first statement article and hash retained |
| Part 2 candidates | jtreeves/advent_of_code_2025, commit `b35f2ec0126e814d46dec2f8630532dd7a83aa4e`; only Problem sections extracted, excluding Solution |
| Day 1 Part 2 | Mirror manually checked for rules, examples, full-revolution warning, and objective; admitted for development testing, not compared word-for-word against authenticated official Part 2 |
| Other Part 2 statements | **Blocked**: some mirrors are abridged rewrites, such as Day 10, which omits original content and adds explanation; unsuitable for an unassisted baseline without review |
| Day 1 expected answers | Independently implemented click-by-click simulation matched both repository assertions |
| Other expected answers | Paired assertions available; independent cross-check pending |

At this stage **13/23 statements** were approved: 12 official Part 1 statements and development Day 1 Part 2. Ten Part 2 statements still needed reliable sources. Approval does not imply that every approved case was evaluated.

The initially collected `2025-v1` remains a rejected local candidate dataset and **was never used for inference**. After detecting rewritten statements, `2025-v2` was created instead of silently modifying and continuing a frozen dataset.

Inputs, third-party source code, answer-bearing source documents, statements, and model artifacts remain under ignored `.aoc/`. The public index contains provenance, hashes, and review status, not input content, statement text, or expected answers.

## Modes and limits

Fixed model: `github-copilot/gpt-6.2-astra`, thinking `high`, Pi SDK 1.6.0.

### single

- No tools, skills, or additional knowledge.
- At most one model request returning the complete JavaScript solution, original tests, and explanation.

### selftest

- Only the custom `self_test` tool, not a default Pi agent with unrestricted bash/read/write.
- Accepts candidate source and node:test source, runs in a fresh temporary directory, and accepts neither file paths nor shell commands.
- At most three test executions and four model requests, including final output. Repairs may use the model's own test feedback.
- No hidden input, expected answers, reference implementation, AoC tools, or Git tools.

Both arms use the same statements, model, effort, final scoring, and session timeout. Their request budgets intentionally differ: this compares tools plus extra reasoning opportunities, not equal-token-budget ablation. A future knowledge arm should reuse the selftest budget.

### Whole-run budget

- At most eight sessions and 20 model-request slots; each session reserves its full allocation before starting.
- 240 seconds per session and 1,200 seconds for the experiment, with time reserved for final tests and grading.
- SDK automatic retries, compaction, and cache warming disabled. The streaming entry point checks its request limit before calling the provider.
- Interrupted sessions consume reserved slots; they are not silently rerun to improve results.
- These are request and time limits, **not a hard dollar cap**. The local ledger is `ledger.json`.

Generated code uses a minimal environment and Node permissions allowing reads only within its test directory, not writes or subprocess creation. **This is not an OS sandbox or a network-isolation guarantee**, and is not claimed safe for arbitrary malicious code.

## Results

| Task | single | selftest | Observed selftest behavior |
| --- | --- | --- | --- |
| Day 1 Part 1 | Passed, 38.9 s | Passed, 25.5 s | One passing test execution, two model requests |
| Day 1 Part 2 | Passed, 27.4 s | Passed, 29.2 s | One passing test execution, two model requests |
| Day 10 Part 1 | Passed, 37.0 s | Passed, 33.3 s | One passing test execution, two model requests |
| Day 10 Part 2 | Data-blocked; no inference | Data-blocked; no inference | Awaiting a complete reliable statement |

- `single`: four scheduled, three attempted, **3/3 passed**, one data-blocked.
- `selftest`: four scheduled, three attempted, **3/3 passed**, one data-blocked.
- These are **three distinct parts**, not six independent tasks; six sessions cover two experimental arms.
- Nine model requests total. Runtime: approximately 103.2 seconds for single and 88.0 seconds for selftest.
- SDK `totalTokens`: 8,693 for single; 18,876 for selftest.
- SDK catalog estimates: approximately US$0.1956 and US$0.2727, **not actual provider billing**.
- Sequential execution, tiny sample size, and variable cache/network conditions prevent concluding that selftest is faster from these timings.

Each part is scored in an independent session. Part 2 receives both statements but not previous candidate code or hidden answers. This does not test website unlock sequencing or full-year completion.

Every passing result includes generated tests, real-input execution, and an exact match with the frozen expected answer. Expected answers are never returned to the model as repair feedback.

### Conclusions not supported

- The results do not establish 100% accuracy across 2025.
- They do not establish that selftest is more accurate: both arms succeeded, and no tool call encountered a failure requiring repair.
- Unit tests verify failure reporting, corrected-code acceptance, and execution limits, but do not replace a real model repair experiment.
- No knowledge-base benefit was demonstrated; no knowledge base was created or used.
- Public historical puzzles may have appeared in pretraining. Runtime reference isolation does not eliminate that possibility.

## Commands and recovery

```sh
npm ci --ignore-scripts
npm test
node automation/dataset-2025.js
node automation/evaluate-2025.js
```

No AoC cookie, real answer submission, or commit in this repository is needed for evaluation.

- Dataset: `.aoc/datasets/2025-v2/`.
- Experiment: `.aoc/evaluations/2025-dev-v1/`, including ledger, results, actual model tasks, artifacts, and usage.
- With matching fingerprints, repeated execution reuses recorded results, including errors and interruptions, rather than spending more requests.
- Changes to code, dependency lock, protocol, or dataset prevent mixed runs. Use a new protocol ID for improved experiments and a new dataset version for data changes. Do not delete failures to pretend a rerun was the first attempt.
- Remove a stale crash lock only after confirming that the previous process has stopped.

## Planned follow-up at the time of this run

1. Find and review the remaining ten Part 2 statements, prioritizing development Day 10 rather than reconstructing it from a summary.
2. Independently verify non-Day-1 reference answers and keep source trust boundaries explicit.
3. Expand development evaluation under a new frozen protocol, preserving failure categories before deciding whether general knowledge is needed.
4. Once genuine development failures exist, compare restricted repair and knowledge support, freeze the resulting configuration, and only then open the holdout set.
