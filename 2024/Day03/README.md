[Advent of Code 2024, Day 3](https://adventofcode.com/2024/day/3)

Scan the text from left to right with one regular expression for the three instruction forms. It requires exact punctuation and one to three ASCII digits per operand, but no word boundary, so instructions embedded in other text still match.

The `enabled` flag starts true. Each control sets it directly rather than toggling it, so it always reflects the latest control. Part 1 adds every matched product; part 2 adds a product only when the flag is true. Both use a `BigInt` total.

For **n** input characters, the scan takes **O(n)** time because each candidate match has bounded length. Matches are processed one at a time, using **O(1)** auxiliary space apart from the accumulator.