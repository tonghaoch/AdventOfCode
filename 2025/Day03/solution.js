export function solve(input, part = 1) {
  const width = Number(part) === 1 ? 2 : Number(part) === 2 ? 12 : 0;
  if (!width) throw new RangeError('Unsupported part');

  let total = 0n;
  for (const bank of input.split(/\r?\n/)) {
    if (!bank) continue;
    if (bank.length < width) throw new RangeError('Bank is too short');

    let start = 0;
    let value = 0n;
    for (let remaining = width; remaining > 0; remaining--) {
      const last = bank.length - remaining;
      let best = start;
      for (let index = start + 1; index <= last; index++) {
        if (bank[index] > bank[best]) best = index;
      }
      value = value * 10n + BigInt(bank[best]);
      start = best + 1;
    }
    total += value;
  }
  return total.toString();
}