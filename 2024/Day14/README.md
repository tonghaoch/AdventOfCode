[Advent of Code 2024, Day 14](https://adventofcode.com/2024/day/14)

**Part 1.** Reduce each position and velocity modulo its axis length, using `BigInt` before converting the small residues to numbers. Compute each position at time 100 directly. Ignore the center lines, count robots rather than distinct tiles in each quadrant, and multiply the four counts using `BigInt`.

**Part 2.** Every horizontal coordinate repeats after 101 steps, and every vertical coordinate repeats after 103. Thus times 0 through 10,402 cover every possible frame. To recognize the picture without a supplied template, score each frame by the number of pairs of occupied tiles sharing a visible edge. This is a recognition heuristic: the tree has many adjoining tiles, unlike the scattered background. Keep the earliest frame attaining the highest score.

For each frame, stamp each distinct tile with the current frame number. When stamping a tile, count its already-stamped neighbors; this counts each edge exactly once, even if robots overlap. A blank border keeps opposite sides of the displayed picture from counting as neighbors, although robot motion still wraps.

**Complexity:** For `N` robots, part 1 takes `O(N)` time and `O(1)` auxiliary space for puzzle-sized integers. With board dimensions `W` and `H` and period `P = W * H`, part 2 takes `O(P * (N + 1))` time and `O(N + W * H)` space.