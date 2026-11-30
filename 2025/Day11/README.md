[Advent of Code 2025, Day 11](https://adventofcode.com/2025/day/11)

Explore the directed graph from `you` for part one or `svr` for part two, treating `out` as terminal. Count incoming edges from reachable devices only. These counts let us process the reachable acyclic graph in topological order: a device is ready once all its reachable predecessors have contributed.

Part two keeps four counts per device, indexed by a two-bit mask recording whether a path has visited `dac` and `fft`. Start with one empty path prefix at `svr`. For each outgoing edge, add each prefix count to the destination count with the destination’s checkpoint bit set, if applicable. This counts every nonempty path prefix exactly once by its last edge. At `out`, only the count with both bits set qualifies, regardless of visit order. Part one uses the same procedure with a single count and no checkpoint bits.

For **V** devices and **E** connections, the algorithm uses **O(V + E)** graph operations and storage slots, since each device has at most four counts. Counts use `BigInt` for exact results; addition cost depends on their bit length.