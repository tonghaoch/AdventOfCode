const mask = 0xffffff;
const radix = 19;
const suffixCount = radix ** 3;
const patternCount = radix ** 4;

function nextSecret(state) {
  state = (state ^ (state << 6)) & mask;
  state = (state ^ (state >>> 5)) & mask;
  return (state ^ (state << 11)) & mask;
}

export function solve(input, part) {
  const mode = Number(part);
  if (mode !== 1 && mode !== 2) throw new RangeError('Unsupported part');

  const revenue = mode === 2 ? new Float64Array(patternCount) : null;
  const lastBuyer = mode === 2 ? new Float64Array(patternCount) : null;
  let secretSum = 0n;
  let buyer = 0;
  let best = 0;

  for (const [token] of input.matchAll(/\S+/g)) {
    const seed = BigInt(token);
    let state = Number(seed & 0xffffffn);
    if (mode === 1) {
      for (let round = 0; round < 2000; round++) state = nextSecret(state);
      secretSum += BigInt(state);
      continue;
    }

    buyer++;
    let previousPrice = Number(seed % 10n);
    let pattern = 0;
    for (let round = 1; round <= 2000; round++) {
      state = nextSecret(state);
      const price = state % 10;
      const digit = price - previousPrice + 9;
      previousPrice = price;
      pattern = (pattern % suffixCount) * radix + digit;
      if (round >= 4 && lastBuyer[pattern] !== buyer) {
        lastBuyer[pattern] = buyer;
        revenue[pattern] += price;
        best = Math.max(best, revenue[pattern]);
      }
    }
  }
  return mode === 1 ? secretSum : best;
}