# Day 1: Secret Entrance

[Advent of Code 2025, Day 1](https://adventofcode.com/2025/day/1)

## Algorithm

Write each rotation distance as `100q + r`. The last two decimal digits give `r`, and the preceding digits give `q` (zero if absent). Each complete revolution visits zero exactly once and returns the dial to its previous position.

For Part 2, count those `q` visits first, then handle the remaining `r` clicks. From position `p`, the next zero is `100 - p` clicks to the right, or `p` clicks to the left. When moving left from zero, the distance is instead `100`: the starting position is not a new click. Since `r < 100`, the remaining rotation reaches zero at most once. Count it when `r` is at least the distance to the next zero, including an exact landing.

For both parts, update the position using only `r`: add for a right rotation, subtract for a left rotation, and take a nonnegative remainder modulo `100`. Part 1 counts instructions that end at zero. Part 2 accumulates visits with `BigInt` to preserve precision for large distances.

## Complexity

Let `n` be the input length and `m` the number of instructions. Splitting and reading the input takes `O(n)` time. Each instruction uses a constant number of arithmetic operations rather than simulating individual clicks; the cost of Part 2's large-integer parsing and addition also depends on operand length. The split input uses `O(n)` space, and the counter's size grows with the number of digits in the answer.
