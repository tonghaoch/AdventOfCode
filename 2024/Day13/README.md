[Advent of Code 2024, Day 13](https://adventofcode.com/2024/day/13)

For each machine, solve `aA + bB = P`, where `a` and `b` are press counts. Part 1 bounds both counts between 0 and 100. Part 2 adds `10^13` to each coordinate of `P` and removes the upper bounds.

**Independent moves:** Let `cross(U,V) = U.x * V.y - U.y * V.x` and `D = cross(A,B)`. Taking cross products of the position equation gives `a = cross(P,B) / D` and `b = cross(A,P) / D`. When `D` is nonzero, this is the only candidate. Count its cost only if both divisions are exact and both counts are allowed. All coordinate arithmetic uses `BigInt`.

**Parallel moves:** Reject a target off the common line. Otherwise, a single moving axis gives an equation `u*a + v*b = target`. The extended Euclidean algorithm finds one integer solution when the greatest common divisor divides the target. All solutions then differ by integer multiples of `(v/gcd, -u/gcd)`. The press bounds restrict that multiplier to an interval. Since `3*a + b` changes by a constant per step, its minimum is at the feasible endpoint in the cheaper direction. If neither button moves, the machine contributes zero whether the prize is unreachable or already at the origin.

Sum the feasible minima because the machines are independent. Parsing takes `O(L)` time and space for input length `L`. Each independent machine needs `O(1)` arithmetic operations; a parallel machine needs `O(1 + log(1 + U))`, where `U` is the largest button component magnitude. The calculation itself uses a constant number of integers per machine.