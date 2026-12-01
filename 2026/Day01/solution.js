export function solve(input, part) {
  const mode = Number(part);
  if (mode !== 1 && mode !== 2) throw new RangeError('Unsupported part');

  const counts = new Map();
  for (const [token] of input.matchAll(/\S+/g)) {
    const id = BigInt(token);
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  if (counts.size < 3) throw new RangeError('Expected at least three distinct IDs');

  const ranked = [...counts].sort((a, b) => mode === 1 ? b[1] - a[1] : a[1] - b[1]);
  return ranked[0][0] * ranked[1][0] * ranked[2][0];
}
