const colors = 'roygbv';

function minimumPeriod(barcode) {
  const n = barcode.length;
  if (n < 2) return n;

  const codes = Int8Array.from(barcode, color => colors.indexOf(color));
  const conflict = new Uint8Array(n);
  const width = n.toString(16).length;
  const zero = '0'.repeat(width);
  const one = '1'.padStart(width, '0');
  const forward = new Array(n);
  const backward = new Array(n);

  for (const bit of [1, 2, 4]) {
    let hasSet = false;
    let hasClear = false;
    for (let i = 0; i < n; i++) {
      const code = codes[i];
      const set = code >= 0 && (code & bit) !== 0;
      const clear = code >= 0 && (code & bit) === 0;
      forward[i] = set ? one : zero;
      backward[n - 1 - i] = clear ? one : zero;
      hasSet ||= set;
      hasClear ||= clear;
    }
    if (!hasSet || !hasClear) continue;

    // Reversing one indicator turns each pair's position difference into a product field index.
    const product = BigInt('0x' + forward.join('')) * BigInt('0x' + backward.join(''));
    const fields = product.toString(16).padStart((2 * n - 1) * width, '0');
    const center = (n - 1) * width;
    for (let distance = 1; distance < n; distance++) {
      const offset = distance * width;
      if (!fields.startsWith(zero, center - offset) || !fields.startsWith(zero, center + offset)) {
        conflict[distance] = 1;
      }
    }
  }

  for (let period = 1; period < n; period++) {
    let distance = period;
    while (distance < n && !conflict[distance]) distance += period;
    if (distance >= n) return period;
  }
  return n;
}

export function solve(input, part = 1) {
  if (Number(part) === 2) return minimumPeriod(input.replace(/\s+/g, ''));
  if (Number(part) !== 1) throw new RangeError('Unsupported part');
  let total = 0;
  for (const line of input.split('\n')) total += minimumPeriod(line.trim());
  return total;
}