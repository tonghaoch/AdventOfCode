[Puzzle link](https://adventofcode.com/2026/day/1)

Count each ID in a map so that it has exactly one entry, regardless of how often it occurs. Sort the entries by count: descending for part 1, ascending for part 2. In either order, the first three entries contain the required IDs. Multiply their IDs, not their counts, using `BigInt` to keep the result exact.

For `n` IDs and `k` distinct IDs, counting and sorting take `O(n + k log k)` time and `O(k)` auxiliary space, treating operations on individual IDs as unit cost.