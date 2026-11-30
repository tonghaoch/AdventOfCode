const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];

export function solve(input, part) {
  const mode = Number(part);
  if (mode !== 1 && mode !== 2) throw new RangeError('Unsupported part');
  const rows = input.trim().split(/\r?\n/);
  const width = rows[0].length;

  function evaluate(start) {
    let frontier = new Map([[start, 1]]);
    for (let height = 1; height <= 9 && frontier.size > 0; height++) {
      const target = String(height);
      const next = new Map();
      for (const [cell, count] of frontier) {
        const row = Math.floor(cell / width);
        const column = cell % width;
        for (const [dr, dc] of directions) {
          const r = row + dr;
          const c = column + dc;
          if (rows[r]?.[c] !== target) continue;
          const neighbor = r * width + c;
          next.set(neighbor, mode === 1 ? 1 : (next.get(neighbor) ?? 0) + count);
        }
      }
      frontier = next;
    }
    let result = 0;
    for (const count of frontier.values()) result += count;
    return result;
  }

  let total = 0n;
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < width; c++) {
      if (rows[r][c] === '0') total += BigInt(evaluate(r * width + c));
    }
  }
  return total <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(total) : total;
}