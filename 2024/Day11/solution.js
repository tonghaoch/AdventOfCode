function addCount(counts, value, amount) {
  counts.set(value, (counts.get(value) ?? 0n) + amount);
}

export function solve(input, part = 1) {
  const rounds = Number(part) === 1 ? 25 : Number(part) === 2 ? 75 : 0;
  if (!rounds) throw new RangeError('Unsupported part');

  let counts = new Map();
  for (const [token] of input.matchAll(/\S+/g)) {
    addCount(counts, BigInt(token), 1n);
  }

  for (let blink = 0; blink < rounds; blink++) {
    const next = new Map();
    for (const [value, amount] of counts) {
      if (value === 0n) {
        addCount(next, 1n, amount);
        continue;
      }
      const digits = value.toString();
      if (digits.length % 2 === 0) {
        const middle = digits.length / 2;
        addCount(next, BigInt(digits.slice(0, middle)), amount);
        addCount(next, BigInt(digits.slice(middle)), amount);
      } else {
        addCount(next, value * 2024n, amount);
      }
    }
    counts = next;
  }

  let total = 0n;
  for (const amount of counts.values()) total += amount;
  return total;
}