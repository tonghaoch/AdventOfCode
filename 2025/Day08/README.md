[Advent of Code 2025, Day 8](https://adventofcode.com/2025/day/8)

Rank pairs by squared Euclidean distance. This gives the same order as distance without taking square roots. `BigInt` keeps distance comparisons and products exact. Equal distances are ordered by the pair's input indices.

**Part 1:** Keep a buffer of candidates for the shortest `k = 1000` pairs. Whenever the buffer reaches `2k`, sort it and keep the first `k`. A discarded pair already has at least `k` pairs ahead of it. Merge the final selection with a disjoint-set structure and multiply the three largest component sizes. Selecting before merging ensures that redundant connections still count toward the budget.

**Part 2:** Processing pairs in rank order and accepting only those that merge circuits is Kruskal's minimum spanning tree algorithm. The pair that first makes the graph connected is therefore the **highest-ranked edge in the tree**. To find it without storing every pair, use Prim's algorithm: for each box outside the tree, remember its cheapest edge into the tree. Choose the cheapest of these edges, add its box, and update the remaining candidates. With the same total edge order, Prim and Kruskal select the same tree. Prim need not select its edges in increasing order, so track the largest selected edge rather than taking the last one visited. Multiply its endpoints' X coordinates.

For `n` boxes, part 1 takes `O(n² log(k+1))` arithmetic operations and `O(n+k)` space. Part 2 takes `O(n²)` arithmetic operations and `O(n)` space.