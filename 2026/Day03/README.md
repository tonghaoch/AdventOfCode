## Counting each square once

Choose the highest corner, breaking a tie by choosing the leftmost. Its edge toward the right has a positive horizontal `run` and a nonnegative vertical `drop` (rows increase downward). Turning that edge by a quarter turn gives the other edge, `(-drop, run)`. The bounding box therefore has width and height `span = run + drop`, measured in grid steps.

Relative to the box's upper-left position, the four corners are `(drop, 0)`, `(span, drop)`, `(run, span)`, and `(0, run)`. Each square has exactly one such representation. Part 1 uses only `drop = 0`; part 2 allows every drop from zero through `span - 1`.

For each span and top row, the solver packs the corner checks into bit operations: shift each of the four rows by its corner's horizontal offset, then intersect them. Each surviving bit is a box position with all four trees present. On sparse row pairs in part 2, it is cheaper to try the occupied upper and lower columns directly. Their difference satisfies `lower - upper = run - drop`, which determines the only possible drop. After checking its range and integrality, only two tree lookups remain.

For height `H`, width `W`, `D = min(H, W)`, and `K = ceil(W / 32)`, preparation takes `O(HW)` time. Counting takes at most `O(H D K)` time for part 1 and `O(H D² K)` for part 2; the sparse scan is selected only when its pair count is no larger than the corresponding packed scan. The row indexes use `O(HK + T)` space for `T` trees, in addition to the input text. Counts are accumulated in a `BigInt`.

[Puzzle link](https://adventofcode.com/2026/day/3)