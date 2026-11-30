[Advent of Code 2024, Day 5](https://adventofcode.com/2024/day/5)

Map each page to its index in the current update. Keep a rule as a directed edge only if both pages are present. The update is valid exactly when every retained edge points from a smaller index to a larger one. Part 1 sums the original middle pages of valid updates; part 2 skips those updates entirely.

For each invalid update in part 2, use a topological sort. Start a queue with the pages that have no prerequisites. When processing a page, decrement the prerequisite count of each successor and append it to the queue when its count reaches zero. A page is therefore placed only after all its prerequisites, so the resulting order respects every applicable rule. Add its middle page to a `BigInt` total.

With `R` rules, `k` pages in an update, and `e` applicable edges, building and checking the graph takes `O(R + k)` expected time with hash lookups. Repair takes `O(k + e)` additional time. The rule list uses `O(R)` space and the current update uses `O(k + e)`, apart from the split input text.