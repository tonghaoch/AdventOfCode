[Advent of Code 2026, Day 9](https://adventofcode.com/2026/day/9)

### Part 1: Resolve forced shapes

A trace is a four-bit mask with exactly two bits set, one for each direction it connects. For each damaged tile, the solver distinguishes **required** directions (a known neighbor points back) from **possible** directions (required directions plus those leading to unresolved neighbors). If two directions are required, they determine the shape. Otherwise, if only two are possible, both must be used. Each repair puts unresolved neighbors back on the worklist; no other tile has gained new local information.

When the worklist empties, only known traces contribute to the `BigInt` total. At zero-based row `r` and column `c`, the contribution is the shape's base cost times `1 + r + 1000*c`.

### Part 2: Enforce one loop

Starting from the partial repair, the solver represents the two sides of a loop with binary face labels. A connection is present exactly when the labels on its sides differ. A parity union-find records which labels are equal or opposite, with all boundary labels identified as the exterior. At each unresolved tile, the solver filters the six shapes against known label relations and records any relations shared by every surviving shape. A second union-find tracks traces already connected by forced edges: joining the ends of such a path is forbidden if it would close a loop before the path covers every trace.

If propagation stalls, the remaining edge choices become Boolean literals. For each unresolved tile, every triple of its four edges must contain both a present edge and an absent edge. This forces exactly two connections, but it does not guarantee a single loop. The solver therefore checks each satisfying assignment for connectivity. If it finds separate cycles, it adds clauses requiring connections across their boundaries and searches again. A connected assignment gives the completed shapes, scored by the same formula as in Part 1.

### Complexity

For `N` grid tiles, Part 1 takes `O(N)` time and space: each tile is fixed at most once and can trigger at most four neighbor checks. A Part 2 propagation pass takes `O(N α(N))` amortized time, where `α` is the inverse Ackermann function. Each pass that requests another pass merges at least one pair of face components, so propagation takes at most `O(N² α(N))` time and `O(N)` space. The Boolean search can take exponential time in the worst case; its storage includes the linear initial encoding plus all retained learned clauses and connectivity cuts.