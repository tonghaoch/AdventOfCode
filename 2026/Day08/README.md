## Algorithm

[Advent of Code 2026, Day 8](https://adventofcode.com/2026/day/8)

Trace each requested position back to the seed instead of building the extended string. Both parts use the same lookup; part two first adds `100000000000000` to the one-based start. Position arithmetic uses `BigInt`.

For a seed of length `s`, the last position after step `n` is `E(n) = s + n(n + 1)/2`, since step `n` appends exactly `n` letters. For a position `i` beyond the seed, double an upper bound until it covers `i`, then binary-search for the smallest `n` with `E(n) >= i`. This identifies the block that introduced the letter.

The last letter of that block came from source position `n` because the copy is reversed. Moving `E(n) - i` places left in the block moves the same distance right in the source, so replace `i` with `n + E(n) - i`. This position belongs to the earlier string. Repeat until `i <= s`, then read `seed[i - 1]`. Reading the requested positions in order gives the password.

## Complexity

Let `L` be the password length and `P` the largest position requested. Each block search takes `O(log P)` integer operations. A backward step maps a position in block `n` to at most `2n - 1`; because block endpoints grow quadratically, this reduces a large index `i` to `O(sqrt(i))`. Thus each lookup needs at most `O(1 + log log P)` backward steps for large `P`, giving an upper bound of `O(L log P (1 + log log P))` integer operations. Besides the seed and the `O(L)` output, the lookup keeps only a constant number of integers of `O(log P)` bits each.