[Advent of Code 2025, Day 5](https://adventofcode.com/2025/day/5)

Sort the ranges by starting ID and build a list of disjoint ranges. Because starts are processed in order, only the last merged range can overlap the next one. If they overlap, keep the larger end; otherwise, append the new range.

For **part 2**, sum `end - start + 1` over the merged ranges. The `+ 1` includes both endpoints, and disjointness ensures each covered ID contributes exactly once. No IDs are enumerated, and the available entries do not affect the sum. Endpoints and lengths use `BigInt` for exact arithmetic.

For **part 1**, binary-search the merged ranges for each available entry and count the matches.

For input length `L`, `R` ranges, and `A` available entries, part 2 takes `O(L + R log(R + 1))` time. Part 1 adds `O(A log(R + 1))` search time. Both use `O(L + R)` space including the split lines. These bounds treat arithmetic and comparisons on IDs as constant-time operations.