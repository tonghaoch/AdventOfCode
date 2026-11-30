[Advent of Code 2024, Day 25](https://adventofcode.com/2024/day/25)

Classify each schematic by its top row, then count the filled cells in each column between the two border rows. A lock occupies its column from the top and a key occupies it from the bottom. Their occupied regions are disjoint exactly when their heights sum to **at most five**: equality fills the column without overlap.

Check every lock against every key once, counting the pair only if every column passes. For input length `N`, `L` locks, `K` keys, and width `W`, the worst-case time is `O(N + L·K·W)`. The height profiles use `O((L + K)·W)` space, and splitting the input into blocks uses up to `O(N)` additional space.