## [Day 10: Icy Expanse](https://adventofcode.com/2026/day/10)

`solve` processes each blank-line-separated region independently and multiplies its minimum command count into a `BigInt` product.

### Part 1: Pay for each robot step

Treat each walkable cell as a vertex. Moving one unit of flow to an adjacent cell costs one. A source supplies one unit at each robot, and each shelter can pass at most one unit to the sink. The solver repeatedly finds a cheapest residual source-to-sink path with queue-based relaxation. Reverse edges let a later path undo an earlier assignment, so a locally convenient shelter need not remain assigned to the first robot that used it.

The flow counts steps, not simultaneous occupancy. This works because robots are interchangeable and moves are issued individually: on a flow path from an occupied start to an empty destination, the last robot along the path can advance first, freeing space for the one behind it. The path's edges are used once in total.

### Part 2: Pay for each broadcast

For isolated robots, precompute each cell's destination for each direction, including self-loops for blocked moves. Shelters use the same movement rules as ordinary cells. A joint position is a tuple of local cell indices; one broadcast updates every index with the **same** direction.

For up to one million joint positions, a reverse breadth-first search starts at all shelter tuples. It generates predecessors by choosing a single direction and combining local predecessors for that direction. Its distance at the starting tuple is therefore the shortest broadcast count.

For larger products, the solver builds reverse distance tables for selected subsets of robots and uses their maximum as an A* heuristic. Any successful full command sequence must solve every subset, so the maximum is a lower bound, even when subsets overlap. If robots share a connected component, the solver instead uses forward breadth-first search on sorted occupied cells. Processing the front robot first in the movement direction lets a follower enter a vacated cell but not one whose occupant stayed put.

### Complexity per region

Let `V` count grid vertices (including allocated wall slots), `E` count residual edges, and `r` count robots. Part 1 uses `r` shortest-path passes, with a worst-case time bound of `O(r V E)`. The graph and distance buffers use `O(V + E)` space; the append-only relaxation queue also retains processed entries during each pass.

For isolated rooms of sizes `n_i`, the joint space has `P = product(n_i)` states. The full reverse table takes `O(P)` space beyond local transition data; decoding tuples and enumerating predecessors takes `O(r P)` time over the four directions (each state has one forward successor per direction). Subset tables have analogous costs on smaller products. A* can visit fewer tuples but may still explore the full product, with tuple updates and heuristic lookups for each expansion. For shared rooms, if `C` occupancy configurations are visited, sorting each successor gives `O(C r log(r + 1))` time and storing configurations takes `O(C r)` position entries, treating cell indices as fixed-size.