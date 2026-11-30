export function solve(input, part) {
  const mode = Number(part);
  if (mode !== 1 && mode !== 2) throw new RangeError('Unsupported part');
  const text = input.trim();
  if (!text) return 0n;

  const rows = text.split(/\r?\n/);
  const width = rows[0].length;
  const visited = new Uint8Array(rows.length * width);
  const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  let total = 0n;

  for (let start = 0; start < visited.length; start++) {
    if (visited[start]) continue;
    const plant = rows[Math.floor(start / width)][start % width];
    const stack = [start];
    visited[start] = 1;
    let area = 0;
    let fenceCount = 0;

    while (stack.length) {
      const cell = stack.pop();
      const row = Math.floor(cell / width);
      const column = cell % width;
      area++;

      for (const [rowStep, columnStep] of directions) {
        const nextRow = row + rowStep;
        const nextColumn = column + columnStep;
        if (rows[nextRow]?.[nextColumn] === plant) {
          const next = nextRow * width + nextColumn;
          if (!visited[next]) {
            visited[next] = 1;
            stack.push(next);
          }
          continue;
        }

        if (mode === 1) {
          fenceCount++;
        } else {
          // Look left along a horizontal fence, or up along a vertical one.
          const previousRow = row - Math.abs(columnStep);
          const previousColumn = column - Math.abs(rowStep);
          const continuesSide = rows[previousRow]?.[previousColumn] === plant &&
            rows[previousRow + rowStep]?.[previousColumn + columnStep] !== plant;
          if (!continuesSide) fenceCount++;
        }
      }
    }
    total += BigInt(area) * BigInt(fenceCount);
  }
  return total;
}