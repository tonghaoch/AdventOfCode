[Lava Flows](https://adventofcode.com/2026/day/7)

Treat every instruction as a linear equation, not necessarily a one-way definition. For example, a midpoint contributes twice the midpoint minus its two endpoints, equal to zero. Both axes have the same coefficients, so each row carries two right-hand sides.

Find the connected component containing `SHOVEL` or `X`. Within it, use sparse elimination, ranking the target last for elimination. Cancel matching leading variables by integer cross-multiplication and remove common factors with a GCD. These operations preserve the equations exactly. A row whose leading variable is the target contains no other variables, so dividing its two constants by that coefficient gives the coordinates, even if some other locations are undetermined.

Indexing takes time linear in the input length. For a component with `m` equations and `n` names, elimination uses at most O(mn²) arithmetic operations and O(mn) coefficient storage in the dense worst case, in addition to the input index. BigInt operation costs depend on coefficient size.