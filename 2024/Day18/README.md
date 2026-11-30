For [RAM Run](https://adventofcode.com/2024/day/18), record the **first** fall number for each cell on the 71-by-71 grid. A cell is open after `k` falls exactly when its first fall number exceeds `k`. Duplicate coordinates still advance the count but never change when a cell first closes.

For part 1, run breadth-first search after at most 1024 falls. Each move has unit cost, so the distance at which the search reaches the exit is the minimum step count. If the exit is unreachable, return `-1`.

For part 2, falling bytes can remove routes but cannot restore one. Binary-search the prefix length, keeping one reachable prefix and one unreachable prefix. When their lengths differ by one, the extra fall is the first disconnection. It must be the first fall at its cell, since a duplicate could not have changed reachability. Look up that cell and return its coordinates. If the complete sequence leaves a route open, return an empty string.

With `G` grid cells, `N` falls, and `L` input characters scanned, part 1 takes `O(L + G)` time. Part 2 takes `O(L + G log(N + 2))` time because each reachability check visits at most `G` cells. Both parts use `O(G)` auxiliary space.