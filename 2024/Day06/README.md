[Guard Gallivant](https://adventofcode.com/2024/day/6)

Simulate the original patrol and record each distinct cell it visits. The number of recorded cells is the part 1 answer. A border of sentinel cells makes stepping off any edge an exit, including at the ends of rows.

For part 2, test each recorded cell except the start as a possible wall. An obstruction can first change the patrol only when the guard would otherwise step into its cell. Thus an off-route obstruction leaves the outcome unchanged: it contributes nothing if the original patrol exits, and preserves the loop if the original patrol already cycles.

During each trial, track the pair `(cell, facing)` before every action, including turns in place. Repeating that pair guarantees a loop because the next action is deterministic; merely revisiting a cell does not. A distinct stamp for each trial lets all trials reuse the same state array without clearing it.

**Complexity:** For `N` map cells and `V` distinct cells on the original route, each simulation examines at most `4N` states. Part 1 takes `O(N)` time, part 2 takes `O(NV)` time, and both use `O(N)` space.