function compareIds(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function solve(input, part = 1) {
  const selectedPart = Number(part);
  if (selectedPart !== 1 && selectedPart !== 2) throw new RangeError('Unsupported part');

  const left = [];
  const right = [];
  for (const line of input.split(/\r?\n/)) {
    const row = line.trim();
    if (!row) continue;
    const [first, second] = row.split(/\s+/);
    left.push(BigInt(first));
    right.push(BigInt(second));
  }

  let total = 0n;
  if (selectedPart === 2) {
    const rightCounts = new Map();
    for (const id of right) rightCounts.set(id, (rightCounts.get(id) ?? 0n) + 1n);
    for (const id of left) total += id * (rightCounts.get(id) ?? 0n);
    return total;
  }

  left.sort(compareIds);
  right.sort(compareIds);
  for (let i = 0; i < left.length; i++) {
    const difference = left[i] - right[i];
    total += difference < 0n ? -difference : difference;
  }
  return total;
}