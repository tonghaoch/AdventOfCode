[Advent of Code 2024, Day 7](https://adventofcode.com/2024/day/7)

Search backward from each target. Left-to-right evaluation means the final operator combines a prefix result with the last operand `x`. For a goal `g`, each allowed operator gives a test for the prefix:

- **Addition:** Try `g - x` if it is nonnegative.
- **Multiplication:** Try `g / x` if `x` is nonzero and divides `g` exactly. If `x` and `g` are both zero, any prefix result works.
- **Concatenation (part 2 only):** Let `s` be ten raised to the number of decimal digits in `x`. Appending `x` to a prefix result `p` gives `p * s + x`. Thus `g % s` must equal `x`, and the required prefix result is the integer quotient `g / s`.

Each step removes exactly one operand. With only the first operand left, it must equal the remaining goal. The search caches failed `(index, goal)` pairs and stops on the first success, so each reachable target contributes once per line. `BigInt` keeps all equation values and the total exact.

**Complexity:** For a line with `n` operands and `S` distinct search states visited, expected time is `O(n + S)` and auxiliary space is `O(n + S)`, counting operations on equation values and set lookups as constant time. The worst-case state count is `O(2^n)` for part 1 and `O(3^n)` for part 2. Actual integer operation costs depend on digit length.