[Advent of Code 2024, Day 12](https://adventofcode.com/2024/day/12)

Flood-fill each region through horizontal and vertical neighbors of the same plant type. Mark cells when pushing them onto the stack so each cell contributes exactly once to the area. An edge is exposed if the neighbor across it is absent or has a different plant type.

For **part 1**, count every exposed edge. For **part 2**, count only the first edge of each straight side. For a horizontal edge, check the cell to the left; for a vertical edge, check the cell above. If that preceding cell has the same plant and its edge facing the same direction is exposed, the current edge continues an existing side. Otherwise it starts a new one. Every straight side has exactly one such start, including sides around holes. Requiring the same facing direction keeps edges that meet only at a diagonal contact from merging.

After each flood fill, multiply the area by the selected fence count using `BigInt` and add it to the total. For `n` cells, the algorithm takes **O(n)** time and **O(n)** space.