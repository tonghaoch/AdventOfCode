[Day 4: Ceres Search](https://adventofcode.com/2024/day/4)

**Part 2:** Visit each interior `A` as a possible center. Compare the northwest corner with the southeast corner, and the northeast corner with the southwest corner. Each pair must contain one `M` and one `S`, in either order. If both pairs pass, count the center once. Each cross has a unique center, so crosses that share corners are still counted separately.

**Part 1:** From each `X`, check the next three cells in each of the eight directions for `M`, `A`, and `S` in order. Count each matching direction; an out-of-bounds cell cannot match.

Both parts take **O(HW)** time for a grid of height `H` and width `W`, with **O(1)** extra search space beyond the parsed rows.