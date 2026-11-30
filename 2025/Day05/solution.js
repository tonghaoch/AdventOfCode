function containsId(ranges, id) {
  let low = 0;
  let high = ranges.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    const [start, end] = ranges[middle];
    if (id < start) high = middle;
    else if (id > end) low = middle + 1;
    else return true;
  }
  return false;
}

export function solve(input, part = 1) {
  const selectedPart = Number(part);
  if (selectedPart !== 1 && selectedPart !== 2) throw new RangeError('Unsupported part');
  const lines = input.split(/\r?\n/);
  const ranges = [];
  let cursor = 0;
  while (cursor < lines.length) {
    const line = lines[cursor++].trim();
    if (!line) break;
    ranges.push(line.split('-').map(BigInt));
  }

  ranges.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  const merged = [];
  for (const [start, end] of ranges) {
    const last = merged[merged.length - 1];
    if (!last || start > last[1]) merged.push([start, end]);
    else if (end > last[1]) last[1] = end;
  }

  if (selectedPart === 2) {
    let total = 0n;
    for (const [start, end] of merged) total += end - start + 1n;
    return total;
  }

  let count = 0;
  for (; cursor < lines.length; cursor++) {
    const line = lines[cursor].trim();
    if (line && containsId(merged, BigInt(line))) count++;
  }
  return count;
}
