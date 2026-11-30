[Advent of Code 2024, Day 16](https://adventofcode.com/2024/day/16)

Run Dijkstra’s algorithm from the east-facing start, storing a distance for each **(tile, heading)** pair. The heading determines which step is possible without turning. Use 1001 circular score buckets: while processing score `s`, queued scores range from `s` to at most `s + 1000`, so distinct active scores never share a bucket.

The first end state removed at its recorded distance gives the minimum score `best` for part 1. At that point every optimal end heading already has distance `best`: its last action had positive cost, so its predecessor was processed earlier.

For part 2, trace backward from **all** end headings at distance `best`. Follow an incoming action only if its predecessor’s distance plus the action cost equals the current distance. This equality means a shortest prefix to the predecessor can be joined to the optimal suffix already traced. Conversely, every action on an optimal route satisfies the equality, since a cheaper prefix would improve the whole route. Visit each matching state once and count distinct tiles rather than headings.

**Complexity:** For `N` map tiles there are at most `4N` states and three outgoing actions per state. The search and traceback take `O(N + best)` time, including score-bucket scanning, and `O(N + 1001)` space. With fixed action costs, `best` is also `O(N)` because a minimum-cost route never repeats a state.