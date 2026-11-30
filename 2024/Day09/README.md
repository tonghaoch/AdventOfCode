[Advent of Code 2024, Day 9](https://adventofcode.com/2024/day/9)

**Part 1:** Expand the runs into blocks. Scan inward from both ends, filling the leftmost hole with the rightmost occupied block until the cursors meet. Sum `position × file ID` over the resulting occupied prefix. For `n` runs and `b` blocks, this takes O(n + b) time and O(b) auxiliary space.

**Part 2:** Keep files and gaps as spans. Merge adjacent gaps, including those separated by a zero-length file, but retain that file's ID. Visit files in descending ID order. A moved file's old span lies to the right of every file still awaiting a turn, so it never needs to be added to the gap list.

Keep a separate gap cursor for each file length from 1 to 9. Gaps only shrink, so once a cursor skips a gap as too short, that length never needs to check it again. The first gap large enough is therefore the leftmost fit. If it lies before the file, consume its prefix; otherwise leave the file in place. For a final start `s` and length `k`, the sum of occupied positions is `k × (2s + k − 1) / 2`. Multiply by the file ID and accumulate with `BigInt`.

Each of the nine cursors traverses the gap list at most once, so part 2 takes O(n) time and O(n) auxiliary space.