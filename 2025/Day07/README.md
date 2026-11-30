[Advent of Code 2025, Day 7](https://adventofcode.com/2025/day/7)

Scan downward, keeping a map of occupied columns. For part 1, each column has weight one: branches that meet form one beam, so a reachable splitter counts once. For part 2, the weight is the number of distinct histories entering that column. Histories at the same position have identical moves available, so their weights can be added without losing any paths.

The timeline total starts at one. When a splitter receives weight `k`, it replaces `k` histories with `2k`, a net gain of `k`. Send weight `k` to each in-bounds neighbor for the next row. A branch leaving the diagram needs no further processing: it is already included in the total. Empty cells simply forward their weight unchanged.

For height `H` and width `W`, the scan uses `O(HW)` expected map and arithmetic operations and stores `O(W)` column weights. Part 2 uses `BigInt` for exact counts; each count needs at most `O(H)` bits because a row can at most double the total.