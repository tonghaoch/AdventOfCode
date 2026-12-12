# Day 12: Unfathomable Workshop

[Advent of Code 2026, Day 12](https://adventofcode.com/2026/day/12)

## Part 1

Find the shortest path from any open cell on the left edge of the depth-9 recursive workshop rooted at room `T` to any open cell on its right edge. Each room defines a recursive layout of child rooms (used at `height > 0`) and a base maze of open `.` and wall cells (used at `height = 0`).

Because the expanded grid has exponentially many cells, the solver builds a memoized compressed graph for each distinct `(room, height, edgeFlags)` tile:

1. **Boundary and endpoint compression**: At each tile, find connected components touching the outer boundary ports or the root `start`/`end` virtual nodes (attached with weight `0` to the outer left and right edges).
2. **Separating live and single-side ports**: Any component that touches only one side of the tile (and neither `start` nor `end`) cannot cross the tile to another side; its ports are stored in `dead[side]` with pairwise shortest distances in `local[side]`. All other boundary/endpoint components are kept in `keep` with pairwise shortest distances in `edges`, and exposed on outer sides via `live[side]`.
3. **Recursive seam stitching**: When two adjacent child tiles meet along a shared side, `buildSeam` combines both tiles' `local` same-side U-turn edges with either unit-weight cell links (at `height = 0`) or recursively memoized sub-seams (at `height > 0`), then computes pairwise shortest distances between their `keep` nodes.

Querying `buildTile('T', 9, 3)` yields a small compressed graph whose direct edge between `start` and `end` gives the shortest path length (or `-1` if unreachable).

### Complexity

With `R` room types, recursion depth `H = 9`, and grid size `n`, there are at most `4R(H + 1)` distinct tile states and `O(R^2 H)` seam states. Each tile or seam computes shortest paths on a small compressed graph of surviving boundary ports (at most `O(K)` vertices with `K` kept/local ports), running in time polynomial in `K` per memoized state and avoiding exponential grid expansion.

## Final star

Part 2 is an event-completion action after earning the other stars, not a separate computational puzzle. `solve(input, 2)` deliberately throws rather than returning a fabricated token, and the automation records final-star completion separately from this Part 1 implementation.

The original verified Part 1 algorithm was retained and formatted for readability; during publication review, the synthetic Part 2 branch was removed and replaced with explicit rejection checks and unit tests.
