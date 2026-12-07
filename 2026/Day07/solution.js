function gcd(a, b) {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b) [a, b] = [b, a % b];
  return a;
}

function format(value, denominator) {
  const sign = value < 0n ? '-' : '';
  if (value < 0n) value = -value;
  const factor = gcd(value, denominator);
  value /= factor;
  denominator /= factor;
  let rest = denominator;
  while (rest % 2n === 0n) rest /= 2n;
  while (rest % 5n === 0n) rest /= 5n;
  if (rest !== 1n) return sign + value + '/' + denominator;
  let text = sign + (value / denominator);
  let remainder = value % denominator;
  if (remainder) text += '.';
  while (remainder) {
    remainder *= 10n;
    text += remainder / denominator;
    remainder %= denominator;
  }
  return text;
}

function add(terms, key, delta) {
  const value = (terms.get(key) || 0n) + delta;
  if (value) terms.set(key, value);
  else terms.delete(key);
}

function reduce(row, pivot, key) {
  const a = row.terms.get(key), b = pivot.terms.get(key);
  const factor = gcd(a, b), scale = b / factor, multiple = a / factor;
  for (const [id, value] of row.terms) row.terms.set(id, value * scale);
  for (const [id, value] of pivot.terms) add(row.terms, id, -multiple * value);
  row.x = row.x * scale - pivot.x * multiple;
  row.y = row.y * scale - pivot.y * multiple;
  let divisor = gcd(row.x, row.y);
  for (const value of row.terms.values()) {
    divisor = gcd(divisor, value);
    if (divisor === 1n) break;
  }
  if (divisor > 1n) {
    row.x /= divisor;
    row.y /= divisor;
    for (const [id, value] of row.terms) row.terms.set(id, value / divisor);
  }
}

export function solve(input, part) {
  const target = Number(part) === 1 ? 'SHOVEL' : 'X';
  const byName = new Map(), rows = [];
  for (const raw of input.trim().split(/\r?\n/)) {
    const words = raw.trim().split(/\s+/);
    if (!words[0]) continue;
    const terms = new Map();
    let x = 0n, y = 0n;
    if (words[2] === 'between') {
      add(terms, words[0], 2n);
      add(terms, words[3], -1n);
      add(terms, words[5], -1n);
    } else {
      add(terms, words[0], 1n);
      const absolute = words[2] === 'at';
      [x, y] = words[absolute ? 3 : 2].split(',').map(BigInt);
      if (!absolute) add(terms, words[4], -1n);
    }
    for (const name of terms.keys()) {
      if (!byName.has(name)) byName.set(name, []);
      byName.get(name).push(rows.length);
    }
    rows.push({ terms, x, y });
  }
  const names = [target], rank = new Map([[target, 0]]), selected = new Set();
  for (let i = 0; i < names.length; i++) {
    for (const index of byName.get(names[i]) || []) {
      if (selected.has(index)) continue;
      selected.add(index);
      for (const name of rows[index].terms.keys()) if (!rank.has(name)) {
        rank.set(name, names.length);
        names.push(name);
      }
    }
  }
  const basis = new Map();
  // Eliminate distant locations first, leaving the requested one until last.
  for (const index of [...selected].reverse()) {
    const row = rows[index];
    while (row.terms.size) {
      let key;
      for (const name of row.terms.keys()) if (key === undefined || rank.get(name) > rank.get(key)) key = name;
      if (basis.has(key)) reduce(row, basis.get(key), key);
      else {
        basis.set(key, row);
        if (key === target) {
          const coefficient = row.terms.get(key);
          const sign = coefficient < 0n ? -1n : 1n;
          return [row.x, row.y].map(value => format(value * sign, coefficient * sign)).join(',');
        }
        break;
      }
    }
  }
  throw new Error('Target is not uniquely determined');
}