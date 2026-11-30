# Advent of Code Solutions

Welcome to my Advent of Code solutions! 🎄

This repository contains my Advent of Code solutions. Existing solutions are written in Go; new automated solutions use JavaScript (Node.js).

## JavaScript + Pi Automation

A Node.js CLI can discover released puzzles, ask Pi to generate JavaScript solutions, run tests, optionally submit answers to Advent of Code, and commit completed solutions locally.

```bash
npm ci --ignore-scripts
npm test
npm run aoc -- --help
```

See [automation/README.md](automation/README.md) for credentials, usage, safety boundaries, and recovery. Submission and Git commits are opt-in; no push is performed. Puzzle statements and personal inputs stay in the ignored `.aoc/` directory. Existing tracked inputs are not modified by this tool.

## About Advent of Code

[Advent of Code](https://adventofcode.com/) is an annual event where participants solve daily coding puzzles during the month of December. The puzzles range from simple logic problems to more complex algorithmic challenges. Each day presents a new set of problems, and the solutions often get progressively harder.

## My Approach

- **Language:** JavaScript (Node.js) for new automated solutions; Go (Golang) for existing solutions.
- **Style:** I aim for clean, readable, and efficient code while solving the problems. Each day's solution is contained in its own folder for easy navigation.
- **Commit Frequency:** I commit solutions daily, typically after solving both parts of the problem.

## Structure of the Repository

Each day's challenge is organized into its own directory:
- **20xx**: Contains the solutions for Advent of Code 20XX.
- **DayXX**: Contains the solutions for Day XX of Advent of Code 20XX.
- **main.go**: Solution for the first&second part of the puzzle.

## Running the Code

To run any solution, follow these steps:

1. Make sure you have Go installed. You can download it from the official [Go website](https://golang.org/dl/).
2. Clone this repository:
    ```bash
    git clone https://github.com/MichaelCTH/AdventOfCode.git
    cd AdventOfCode
    ```
3. Navigate to the specific day’s folder and run the solution. For example:
    ```bash
    cd 2024/Day01
    go run main.go
    ```

## Contributing

Feel free to explore the solutions or suggest improvements! If you want to contribute, just fork the repository and open a pull request with your improvements or alternate solutions.

## License

This repository is open source and available under the MIT License. See the [LICENSE](LICENSE) file for more details.


## Feedback

If you have any suggestions or want to discuss specific solutions, feel free to open an issue or reach out!
