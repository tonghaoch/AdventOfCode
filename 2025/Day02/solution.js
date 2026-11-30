function sumForWidth(low, high, length, width, powers) {
  const scale = powers[width];
  const factor = (powers[length] - 1n) / (scale - 1n);
  let first = (low + factor - 1n) / factor;
  let last = high / factor;
  if (first < powers[width - 1]) first = powers[width - 1];
  if (last >= scale) last = scale - 1n;
  if (first > last) return 0n;
  return factor * (first + last) * (last - first + 1n) / 2n;
}

export function solve(input, part) {
  const mode = Number(part);
  if (mode !== 1 && mode !== 2) throw new RangeError('Unsupported part');
  const powers = [1n];
  let total = 0n;
  for (const range of input.trim().split(',')) {
    const [low, high] = range.split('-').map(value => BigInt(value.trim()));
    const maxLength = high.toString().length;
    while (powers.length <= maxLength) powers.push(10n * powers[powers.length - 1]);
    for (let length = low.toString().length; length <= maxLength; length++) {
      if (mode === 1) {
        if (length % 2 === 0) total += sumForWidth(low, high, length, length / 2, powers);
        continue;
      }
      const sumsByShortestWidth = new Map();
      for (let width = 1; width * 2 <= length; width++) {
        if (length % width !== 0) continue;
        let sum = sumForWidth(low, high, length, width, powers);
        for (const [shorter, contribution] of sumsByShortestWidth) {
          if (width % shorter === 0) sum -= contribution;
        }
        sumsByShortestWidth.set(width, sum);
        total += sum;
      }
    }
  }
  return total.toString();
}