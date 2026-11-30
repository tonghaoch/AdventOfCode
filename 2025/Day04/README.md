[Advent of Code 2025, Day 4](https://adventofcode.com/2025/day/4)

Store each roll's current neighbor count in a grid with an empty border, so the same eight offsets work even at the edges. Queue every roll whose initial count is below four. The initial queue length is the answer to part 1.

For part 2, remove rolls from the front of the queue. Each removal decreases the count of every remaining neighbor by one. Append a neighbor exactly when its count drops from four to three: that is the moment it first becomes removable. Counts never increase, so a queued roll stays removable and is never queued twice. When the queue is exhausted, no remaining roll qualifies, and the total number of queue entries is the answer.

For a grid of height `H` and width `W`, both time and space are `O(HW)`: each roll needs at most eight checks during initialization and eight more at removal.