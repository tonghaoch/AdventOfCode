[Advent of Code 2025, Day 10](https://adventofcode.com/2025/day/10)

**Part 1.** Represent the lights as bits and each press as XOR with a button mask. Breadth-first search from zero reaches the requested pattern at its minimum press count. With `B` buttons and `R` reachable patterns, this takes `O(BR)` mask operations and `O(R + B)` masks of storage.

**Part 2.** Split each button's press count into an odd-or-even bit and twice a smaller count. Let `S` be the subset of buttons with an odd count, and let `v` be the increment vector from pressing each button in `S` once. For a target `t`, this choice is possible only if `t − v` is nonnegative and even in every counter. Its minimum cost is then `|S| + 2 × minimum((t − v) / 2)`: press the subset once and double every press in a solution for the smaller target. Every solution decomposes this way, so taking the minimum over the subsets is exact.

Enumerate subsets once per machine, group their increment vectors by parity, and retain only the cheapest subset for each identical vector. Memoize the minimum for each remaining target, with zero costing no presses. Each recursive step at least halves the largest level. Machines are independent, so their minima add.

Counter vectors are packed into `BigInt` lanes wide enough for a target level or a subset sum, plus a guard bit per lane. Setting the guards before subtraction prevents borrowing between counters; a cleared guard identifies an overshoot. After checking parity and removing the guards, one shift halves every lane.

For `B` distinct buttons, subset enumeration costs `O(2^B)` packed operations. If the search visits `M` targets and the largest parity group has `G` distinct vectors, the search costs `O(MG)` packed operations. With `U` stored subset vectors and maximum target level `H`, storage is `O(U + M + B + log(H + 2))` packed values and stack entries, apart from the input wiring and lane layout. Packed-operation costs depend on the vector's bit width.