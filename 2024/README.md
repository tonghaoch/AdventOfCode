# Advent of Code 2024: JavaScript Rebuild

This year has 25 days and 49 computational parts. Day 25's final star is an event-completion action, not another algorithm task.

The previous Go solutions for Days 1-11, shared Go utilities, and Go module file were retired from the current tree. They remain available in Git history. Before removal, all 39 legacy files (16 Go files, one module file, and 22 input/example files) were backed up and byte-verified locally under `.aoc/legacy-go-2024/`. Its private manifest records source paths, file sizes, SHA-256 hashes, and the source commit. That machine-local backup is intentionally not included in clones.

Rebuild uses the current AoC account's input, never the legacy repository input or the backup. Already accepted parts are independently reimplemented and checked against the website's stored answers, without resubmitting them. Old Go code and reference answers are not passed to Pi.

```sh
# Start with one day
npm run aoc -- solve --year 2024 --day 1 --rebuild --submit --commit

# Continue through every released day
npm run aoc -- solve --year 2024 --rebuild --submit --commit
```

Repeated invocations resume the same rebuild run rather than regenerate finished days. New JavaScript files will appear in `DayXX/` as days finish. No production rebuild was started as part of the legacy cleanup; account credentials are required for that step.

For an uncertain submission, inspect the matching rebuild namespace first:

```sh
npm run aoc -- doctor --year 2024 --day 1 --rebuild
```

See [the automation guide](../automation/README.md) for recovery, publication safeguards, and audit commands.
