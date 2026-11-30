[Advent of Code 2025, Day 9](https://adventofcode.com/2025/day/9)

Both parts try every unordered pair of red tiles as opposite corners. The area is `(|Δx| + 1) × (|Δy| + 1)` because both endpoint tiles count. Coordinates and areas use `BigInt`.

Part 2 needs a containment test. On each axis, keep each vertex coordinate as its own group and insert one group for each **nonempty** gap of integer coordinates. The loop edges lie on vertex rows or columns and end only at vertices, so every tile in a compressed cell has the same boundary/interior/exterior classification. Adjacent integer coordinates need no gap group: there is no tile between them.

Mark boundary cells, then scan each compressed row from left to right. Crossing a vertical edge toggles the inside state; count the edge from its lower coordinate inclusive to its upper coordinate exclusive so vertices do not cause duplicate crossings. Boundary cells remain allowed regardless of parity. Build a 2D prefix sum counting exterior cells. A candidate covers whole compressed cells, so it is valid exactly when its prefix-sum query returns zero. The query checks containment only; the area still uses the original coordinates.

For `n` red tiles, part 1 uses **O(n²)** arithmetic operations and **O(n)** space. Part 2 has **O(n)** groups per axis, so marking edges and building the prefix sum take **O(n²)** operations. Each pair then needs only a constant-time query, giving **O(n²)** total operations and **O(n²)** space.