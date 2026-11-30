[Advent of Code 2024, Day 22](https://adventofcode.com/2024/day/22)

Each secret update uses three shifts and XORs. Masking to 24 bits after each XOR implements the required reductions. Part 1 adds the state after exactly 2000 updates from each seed to a `BigInt` sum.

For part 2, the initial price comes from the **original seed**, not its masked state. Each new price gives one change in the range −9 to 9. Adding 9 turns that change into a base-19 digit. Keeping the last three digits and appending the new digit gives a rolling key that uniquely identifies the latest four changes once four updates have occurred.

For each key, two arrays record its total revenue and the last buyer who contributed. Scanning chronologically means the first match for a buyer adds the sale price; the buyer stamp excludes every later match, even if the first sale was at zero. Since all prices are nonnegative, the largest running total is also the best final revenue.

For `n` buyers, part 1 takes `O(2000n)` time and a constant number of accumulators. Part 2 takes `O(2000n + 19⁴)` time including array initialization, and `O(19⁴)` auxiliary space independent of the number of buyers.