[Advent of Code 2026, Day 2](https://adventofcode.com/2026/day/2)

**Part 1:** Track the current color index, starting at red. For each instruction, subtract the current index from the destination index. If the difference is zero or negative, add six: the robot must move forward, even when the color stays the same.

**Part 2:** Count the instructions of each color. From any waypoint, the current color gives a move of six, the preceding color gives five, and each further step backward reduces the move by one. The greedy choice therefore consumes all copies of the current color, then scans backward to the first color still available. Since skipped colors are absent and visited colors are exhausted, a single backward scan starting at red suffices. For each nonempty group, add the distance to its first waypoint plus six for each remaining copy.

For input length `n`, both parts use **O(n)** counter operations and a constant number of counters. The `BigInt` counters require **O(log(n + 1))** bits for nonempty input.