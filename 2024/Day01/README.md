[Advent of Code 2024, Day 1](https://adventofcode.com/2024/day/1)

**Part 2:** Count the occurrences of each right-column ID in a map. For each left-column entry `id`, add `id` times its mapped count, using zero if it is absent. Visiting every left entry ensures that repeated IDs contribute once per occurrence. For `n` rows, this takes expected **O(n)** time and **O(n)** space.

**Part 1:** Sort both columns numerically, then sum the absolute differences between entries at the same index. Sorting takes **O(n log n)** comparisons, and the columns occupy **O(n)** space.

Both parts use `BigInt` for IDs and score arithmetic to avoid rounding.