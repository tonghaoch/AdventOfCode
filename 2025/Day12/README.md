# Day 12: Christmas Tree Farm

[Advent of Code 2025, Day 12](https://adventofcode.com/2025/day/12)

## Part 1

Count regions that can contain their requested presents without overlap. Generate each shape's distinct rotations and reflections, then reject a region if it has insufficient area or a required shape has no fitting orientation.

A sufficient packing check assigns each present its own disjoint rectangular slot. If enough slots fit, the region is feasible. Failure of this shortcut is inconclusive because shapes may interlock.

For remaining cases, scan cells in row-major order. The first undecided cell is either empty or the first occupied cell of a remaining shape placement. Explore both possibilities. A `BigInt` bit mask checks overlap; the remaining unused area bounds empty-cell choices. Memoize failed states using the scan position, occupancy mask, and remaining shape counts.

For a region with `A` cells and `V` placement variants, the search has depth at most `A` and at most `V + 1` choices per step: `O((V + 1)^A)` nodes in the worst case, with polynomial work per node. Storage includes at most `A` recursive frames and 100,000 memoized failures. Real-input performance benefits from the early rejection and sufficient-packing checks; arbitrary dense cases can still be expensive.

## Final star

Part 2 is an event-completion action after earning the other stars, not another packing problem. There is no input-derived numeric answer to compute. `solve(input, 2)` deliberately throws rather than returning a fabricated token. The automation handles final-star status separately from this Part 1 implementation.

The original generated Part 1 implementation was retained. During publication review, the synthetic Part 2 branch was removed and its tests were replaced with explicit rejection checks.
