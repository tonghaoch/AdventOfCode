export function solve(input, part) {
  const [, seed, first, length] = input.match(/Seed:\s*(\w+)\s+Password start:\s*(\d+)\s+Password length:\s*(\d+)/i);
  const size = BigInt(seed.length);
  const start = BigInt(first) + (Number(part) === 2 ? 100000000000000n : 0n);
  const stop = start + BigInt(length);
  const end = n => size + n * (n + 1n) / 2n;
  let result = '';
  for (let position = start; position < stop; position++) {
    let index = position;
    while (index > size) {
      let low = 1n, high = 1n;
      while (end(high) < index) high *= 2n;
      while (low < high) {
        const mid = (low + high) / 2n;
        if (end(mid) < index) low = mid + 1n;
        else high = mid;
      }
      index = low + end(low) - index;
    }
    result += seed[Number(index - 1n)];
  }
  return result;
}