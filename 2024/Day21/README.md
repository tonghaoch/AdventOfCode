[Advent of Code 2024, Day 21](https://adventofcode.com/2024/day/21)

**Key invariant:** After a robot presses a key, its arm stays on that key, but every arm controlling it points at `A`: each had to activate the next one. Thus the cost of the next press depends only on the robot's current key and its target. A table of pairwise costs suffices for an entire layer.

Start with the human's table, where pressing any key costs one. To build the next table, run Dijkstra's algorithm from each starting key on the controlled pad. The search tracks both the controlled arm's position and the controller's last key (initially `A`). Sending an arrow moves the arm to a legal neighbor and costs the previous table's entry from the last key to that arrow. At any reached position we can instead finish by paying the cost from the last key to `A`. Taking the cheapest finish for each target considers every legal walk without emitting an unwanted intermediate key.

Build tables for 2 or 25 directional pads, then once for the numeric pad. Sum the numeric transitions in each code starting at `A`, multiply by its decimal value, and accumulate with `BigInt`.

**Complexity:** Each search has at most `11 × 5` states, so scanning the frontier for its minimum is bounded work for these fixed keypads. With `d` directional layers and `n` input characters, the algorithm uses `O(d + n)` arithmetic operations. Only a constant number of fixed-size tables are live at once; tokenizing the input takes `O(n)` additional space.