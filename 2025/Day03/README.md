[Advent of Code 2025, Day 3](https://adventofcode.com/2025/day/3)

Choose each digit from left to right. If a bank has length `n` and `r` digits are still needed, the next choice can be no later than index `n - r` (using zero-based indices). Scan from the first unused position through that limit and take the **earliest occurrence of the largest digit**.

All candidates have the same final width, so a larger digit at the first differing position outweighs every possible suffix. For equal digits, choosing the earlier occurrence leaves every suffix available to the later one. The greedy choice therefore preserves an optimal completion at each step. Accumulate the chosen digits in base ten and sum the bank values with `BigInt`.

For total input length `N` and selection width `k`, the scans take **O(kN)** time, linear for either fixed width (2 or 12). The selection uses a constant number of variables per bank; splitting the input into lines uses **O(N)** space.