[Advent of Code 2024, Day 10](https://adventofcode.com/2024/day/10)

Process each zero separately. Its frontier initially contains just the starting cell with count one. At each height, extend the frontier only to orthogonal neighbors with the next digit. The two parts differ in how they handle arrivals at the same cell:

- **Part 1:** Store one regardless of how many routes arrive. After the last step, each reachable peak contributes exactly once.
- **Part 2:** Add the incoming counts. Each route to a neighbor has a unique prefix ending at its preceding cell, so this sum counts every route exactly once, even when routes merge.

Sum the final frontier values across all starts. One start has at most `4^9` complete routes, so its counts fit safely in a JavaScript number; the combined total uses `BigInt`.

**Complexity:** For `N` grid cells, expected time is `O(N)` with constant-time map operations. Each start needs at most nine rounds, and its frontiers stay within nine steps of that start, so their sizes are bounded independently of `N`. The parsed rows use `O(N)` space, with `O(1)` additional frontier space.