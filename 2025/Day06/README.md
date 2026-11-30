[Advent of Code 2025, Day 6](https://adventofcode.com/2025/day/6)

Keep the rows aligned and scan for columns that are blank in every row, treating missing characters at a ragged right edge as spaces. Each run of occupied columns is one problem. Scanning one column past the worksheet closes the final run without requiring a trailing separator.

For **part 1**, each number row contributes one horizontal operand from the run. For **part 2**, visit the run's columns from right to left. In each column, concatenate the digits above the operator row from top to bottom to form one operand. Fold the operands using the run's operator, then add its result to the total. All arithmetic uses `BigInt`.

For height `H` and maximum width `W`, the algorithm performs `O(HW)` character work, plus integer conversion and arithmetic costs. It stores the input rows and builds only one operand at a time.