[Advent of Code 2024, Day 8](https://adventofcode.com/2024/day/8)

Group antennas by frequency during the grid scan. Pair each new antenna with the earlier members of its group so that every matching pair is processed exactly once.

- **Part 1:** For a pair `A, B` with displacement `d = B - A`, mark `A - d` and `B + d` if they are in bounds.
- **Part 2:** Divide both components of `d` by their greatest common divisor in absolute value. The resulting step has coprime components, so it moves to the next lattice point on the line without skipping any. Walk from `A` in both directions until leaving the grid. This includes both antennas, any cells between them on the line, and all in-bounds extensions.

A set of cell indices counts each marked location once, even where lines overlap. For `N` grid cells, `P` matching pairs, and maximum grid dimension `L`, expected time is `O(N + P)` for part 1 and `O(N + P·L)` for part 2: each pair's line contains at most `L` grid cells. Space is `O(N)` for either part.