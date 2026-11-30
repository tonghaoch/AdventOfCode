[Advent of Code 2024, Day 15](https://adventofcode.com/2024/day/15)

Each occupied box cell stores the index of the box’s **leftmost cell**. In part 1 a box occupies one cell; in part 2 it occupies two, so touching either half identifies the same box. The robot’s position is stored separately and always advances by at most one cell.

Before pushing, collect the boxes that must move. Start with the box the robot touches, inspect every cell it would occupy after the step, and add any box found there to the set. This catches vertical pushes that branch into two boxes. The set prevents checking a box twice, including when a horizontal move overlaps the box’s own old position.

If any destination is a wall, reject the move without changing the map. Otherwise, every destination is empty or belongs to a moving box. Clear all old positions before writing the new ones so the result does not depend on update order. Finally, sum `100 * row + column` at each box’s leftmost cell, excluding the grid’s padding from both coordinates.

For **A** expanded map cells, **L** movement-section characters, and **K** total box visits across push attempts, expected time is **O(A + L + K)** using set membership. Auxiliary space is **O(A)**.