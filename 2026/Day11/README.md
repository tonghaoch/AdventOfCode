[Advent of Code 2026, Day 11](https://adventofcode.com/2026/day/11)

### Part 1: Evaluate one start

Start the accumulator at `2026`. For each instruction, test its guard against the current value, then apply the addition or reflection only if the guard passes. All accumulator arithmetic uses `BigInt`, and the final value is returned as a decimal string.

### Part 2: Propagate counts of starts

Let `B = 2026 + Σ |X|`, summing over the arithmetic constants. In reverse, an executed addition has predecessor `y - X`, a reflection has predecessor `X - y`, and a skipped instruction has predecessor `y`. None increases the magnitude by more than `|X|`. Thus every start that can reach `2026` lies in `[-B, B]`.

Instead of visiting those integers, store **changes in multiplicity**: a jump at `k` records the count at `k` minus the count at `k - 1`. Initially there is one start at every value in the bound, represented by just two jumps: `+1` at `-B` and `-1` at `B + 1`.

For a guard, split the count distribution at the first key on the upper side: `Y` for `< Y`, or `Y + 1` for `> Y`. The sum of jumps below the cut gives the count immediately to its left. Subtract that count at the cut to close the lower distribution and add it there to open the upper one. This makes the two sides independently transformable, even when the cut falls inside a constant-count interval.

Skipped jumps stay in place. Addition shifts each active jump by `X`. Reflection sends a jump at `k` to `X - k + 1` with opposite sign: the adjacent integers `k - 1` and `k` now appear in reverse order. Add jumps with matching keys so overlapping outputs count all their starts, dropping zero totals. After the last instruction, the sum of jumps at keys up to and including `2026` is the requested count.

### Complexity

For `n` parsed instructions, Part 1 takes `O(n)` time and constant working space beyond the program. If `J` is the maximum number of stored jumps at any stage, Part 2 takes `O(nJ)` expected time and `O(J)` working space, assuming constant-time map operations and counting each `BigInt` operation as one step. The parsed program uses `O(n)` additional space. The jump count grows by at most two per instruction because only the guard cut introduces extra jumps, so `J = O(n)` even if the numeric range is enormous.