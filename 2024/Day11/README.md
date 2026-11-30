[Advent of Code 2024, Day 11](https://adventofcode.com/2024/day/11)

Stones do not interact, so their order is irrelevant to the count. Keep a map from each value to its multiplicity. For each blink, transform each distinct value once and add its multiplicity to each child's entry in a fresh map. If both halves are equal, the same entry receives two additions. The fresh map therefore counts exactly the stones present after that blink, without transforming any child too early.

Sum the multiplicities after 25 blinks for part one or 75 for part two. Both values and counts use `BigInt` for exact arithmetic; parsing a split half as a `BigInt` also discards leading zeros.

For $N$ initial stones, $R$ blinks, and at most $U$ distinct values in any round, the algorithm performs $O(N + RU)$ expected map operations and stores $O(U)$ map entries at once. Decimal conversion and arithmetic costs depend on the lengths of the numbers involved.