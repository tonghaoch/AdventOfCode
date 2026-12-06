[Puzzle link](https://adventofcode.com/2026/day/6)

Build an undirected graph with a set of neighbors for each light. Keep IDs as strings so even a large numeric label is returned exactly.

**Recover local coordinates.** In a nontrivial square grid, the four degree-two lights are its corners. Choose one as the origin and run breadth-first search from it. If a side spans `s` wires, either corner at distance `s` can serve as `(s, 0)`; the opposite corner is at distance `2s`. Run a second search from the chosen side endpoint.

Grid distances are Manhattan distances. A light at `(x, y)` therefore has distances `a = x + y` from the origin and `b = s - x + y` from the side endpoint. Subtracting gives `x = (a - b + s) / 2`, then `y = a - x`. For part one, return the ID at `(s/2, s/2)`.

**Orient the grid.** For part two, measure offsets from light `1` so translation is already accounted for. Try both axis orders and both signs for each axis. These eight choices cover every rotation and reflection. Keep the choice that places lights `2` and `3` at their required coordinates, then apply it to the offset of light `2026` and add the known position of light `1`.

For input length `L`, `V` lights, and `E` distinct wires, expected time is `O(L + V + E)` with hash maps and sets. The graph and searches use `O(V + E)` space, plus `O(L)` for parsing and ID text.