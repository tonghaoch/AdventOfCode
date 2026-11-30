export function solve(input, part) {
  const mode = Number(part);
  if (mode !== 1 && mode !== 2) throw new RangeError('Unsupported part');

  let active = null;
  let splits = 0;
  let timelines = 1n;
  for (const [row] of input.matchAll(/[^\r\n]+/g)) {
    if (active === null) {
      const start = row.indexOf('S');
      if (start !== -1) active = new Map([[start, 1n]]);
      continue;
    }

    const next = new Map();
    const forward = (column, count) => {
      if (column < 0 || column >= row.length) return;
      next.set(column, mode === 1 ? 1n : (next.get(column) ?? 0n) + count);
    };

    for (const [column, count] of active) {
      if (row[column] === '^') {
        if (mode === 1) splits++;
        else timelines += count;
        forward(column - 1, count);
        forward(column + 1, count);
      } else {
        forward(column, count);
      }
    }
    active = next;
  }
  return mode === 1 ? splits : timelines;
}