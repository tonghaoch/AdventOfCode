# Advent of Code Solutions

JavaScript (Node.js ESM) solutions with a Pi-powered automation pipeline.

- **2026:** Day 1-12 implementations, tests, and explanations are available under `2026/`.
- **2025:** Day 1-12 implementations, tests, and explanations are available under `2025/`.
- **2024:** Day 1-25 implementations, tests, and explanations are available under `2024/` (rebuilt in JavaScript; legacy Go files were removed from the current tree while keeping Git history intact). See [2024/README.md](2024/README.md).

## Setup

Requires Node.js 24.11+ and locally configured Pi credentials for GitHub Copilot / GPT-6.2 Astra (overridable via `PI_AOC_PROVIDER`, `PI_AOC_MODEL`, `PI_AOC_THINKING`, and `PI_AOC_PART2_THINKING`). The project uses `medium` reasoning effort for Part 1 and post-submission test/documentation finalization, and `high` for Part 2, reusing one in-memory Pi session within each day while isolating different days. During solving, only `solution.js` is generated before submission; `solution.test.js` and `README.md` are generated and verified after accepted answers before publication.

```sh
npm ci --ignore-scripts
npm run test:all
npm run aoc -- setup
npm run aoc -- --help
```

Run `npm run aoc setup` in an interactive terminal, including PowerShell. The wizard asks for your AoC session cookie (hidden input), a User-Agent with contact information, and optional repository-local Git author details, then asks for confirmation before saving. Credentials stay in Git-ignored `.aoc/credentials.json` as plaintext; Git author settings apply only to this repository. Pi authentication remains separate.

See [automation/README.md](automation/README.md#installation-and-credentials) for step-by-step setup, safety boundaries, recovery, and evaluation protocols. Never commit session cookies, statements, or personal inputs.

To preview the terminal layout and status colors without reading credentials or running a puzzle:

```sh
node automation/preview-output.js
```

Output uses grouped sections and explicit `[INFO]`, `[RUN]`, `[OK]`, `[WARN]`, `[ERROR]`, and `[TIMING]` labels. Color is automatic in interactive terminals and disabled for redirected output, `NO_COLOR`, or `TERM=dumb`. See the [console output guide](automation/README.md#console-output) for JSON reports and PowerShell examples.

## Solve or rebuild

```sh
# Solve a day, but do not submit an answer
npm run aoc -- solve --year 2024 --day 1

# Rebuild a previously solved day; accepted answers are checked locally, never reposted
npm run aoc -- solve --year 2024 --day 1 --rebuild --submit --commit

# Rebuild every released day, resuming after interruptions
npm run aoc -- solve --year 2024 --rebuild --submit --commit

# Prewarm Pi without inference, then fetch the puzzle starting at T+1s
npm run aoc -- solve --year 2026 --day 1 --wait --submit --commit
```

`--submit` permits submission only for parts that are not already accepted, and automatically claims an available final star after the final day's computational solution is published. Already-claimed final stars are skipped; no separate command is needed. `--commit` creates local English commits after verification and requires a clean worktree. No automatic push is performed. Both the original solver and rebuild mode keep durable state under ignored `.aoc/` storage; rebuild mode uses its own namespace and never provides old solutions or reference answers to the model.

`--wait` supports a single day. It prepares Pi 120 seconds before midnight EST (05:00 UTC), without model inference, then directly fetches the puzzle at T+1 second without a calendar preflight. If it receives a release-time 404, subsequent probes normally start at T+3, T+5, T+7 and T+9 seconds. AoC client requests use a two-second default start interval, remain serialized, and continue to respect server cooldowns. The statement goes to ready Pi while personal input downloads in the background. Keep the process running: it cannot wake a sleeping computer or restart a closed terminal. See the automation guide for timing logs, bounded release checks, cancellation, and the remaining network/provider latency limits.

Each published day contains:

```text
YYYY/DayXX/
  solution.js       # export function solve(input, part)
  solution.test.js  # node:test tests with original test data
  README.md         # English explanation and complexity analysis
```

Run tests for a published day with `node --test YYYY/DayXX/solution.test.js`, or run every published solution test with `npm run test:solutions`. Supply your private input to `solve(input, part)` as described in the automation guide. To audit or summarize a year from local cache without network access, run `npm run audit -- --cache .aoc/ACCOUNT_HASH --year 2026` or `npm run report -- --cache .aoc/ACCOUNT_HASH --year 2026`.

## Repository policy

All committed documentation, comments, test descriptions, and commit messages are in English. Personal data stays local. Existing historical inputs remain in old Git commits; removing them from the current tree does not erase published history.

## License

Solution code and tooling are covered by the [MIT License](LICENSE). Advent of Code statements and inputs are not included in this license. See [Advent of Code](https://adventofcode.com/) for the original puzzles and site policies.
