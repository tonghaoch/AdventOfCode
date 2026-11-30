export function solve(input, part = 1) {
  const mode = Number(part);
  if (mode !== 1 && mode !== 2) throw new RangeError('Unsupported part');
  let position = 50;
  let endpoints = 0;
  let clicksAtZero = 0n;

  for (const raw of input.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const digits = line.slice(1);
    const tail = Number(digits.slice(-2));
    const left = line[0] === 'L';

    if (mode === 2) {
      const laps = digits.slice(0, -2);
      if (laps) clicksAtZero += BigInt(laps);
      const toZero = left ? (position || 100) : 100 - position;
      if (tail >= toZero) clicksAtZero++;
    }

    position = (position + (left ? -tail : tail) + 100) % 100;
    if (position === 0) endpoints++;
  }
  return mode === 1 ? endpoints : clicksAtZero;
}