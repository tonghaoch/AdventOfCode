[Race Condition](https://adventofcode.com/2024/day/20)

Run breadth-first search twice on the ordinary track. The search from the start gives the shortest time to each cheat entry and the baseline time to the finish. The search from the finish gives the shortest remaining time from each cheat exit, because ordinary moves are reversible.

For fixed entry and exit cells, the fastest cheat takes their Manhattan distance: walls do not matter during that segment. Enumerate each exit within distance 20 of each reachable entry (distance 2 is the limit for part 1). Distances zero and one can be skipped because the same movement is already possible without cheating.

Count an ordered pair exactly when `time to entry + Manhattan distance + time from exit` is at most `baseline - 100`. This sum is attainable by joining the three shortest segments, and no route using those endpoints can be faster. Enumerating exit cells rather than routes counts each pair only once.

For **N** grid cells and cheat radius **R**, the searches take **O(N)** time and the endpoint scan takes **O(NR²)** time. Space usage is **O(N)**.