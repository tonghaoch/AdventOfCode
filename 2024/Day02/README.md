Check each report in both possible directions. For a chosen direction, scan the levels and compute each step relative to the previous retained level. A step is valid if its directed difference is from 1 through 3. Using `BigInt` keeps that comparison exact.

If the scan finds no invalid step, the report qualifies without a removal. Otherwise, part 1 rejects that direction. In part 2, the first invalid pair limits the search to **two possible removals**: deleting any other level leaves that pair adjacent and still invalid. Scan again skipping each candidate in turn. Comparing against the previous retained level also checks the new step across the deletion. Count the report once if either direction works.

**Complexity:** Each direction takes at most three scans. For bounded-width levels and input length *n*, the total time is O(n). Splitting and parsing the input uses O(n) auxiliary space; each scan needs only O(1) additional state.

[Advent of Code 2024, Day 2](https://adventofcode.com/2024/day/2)