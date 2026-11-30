export function solve(input, part = 1) {
  const mode = Number(part);
  if (mode !== 1 && mode !== 2) throw new RangeError('Unsupported part');
  const rows = input.split(/\r?\n/).filter(row => row.trim() !== '');
  const width = rows.reduce((largest, row) => Math.max(largest, row.length), 0);
  const operatorRow = rows.length - 1;
  let total = 0n;
  let start = -1;

  for (let end = 0; end <= width; end++) {
    if (rows.some(row => end < row.length && /\S/.test(row[end]))) {
      if (start === -1) start = end;
      continue;
    }
    if (start === -1) continue;

    const operator = rows[operatorRow].slice(start, end).trim();
    if (operator !== '+' && operator !== '*') throw new Error('Invalid operator');
    let value = operator === '+' ? 0n : 1n;
    function apply(token) {
      if (!token) return;
      const operand = BigInt(token);
      value = operator === '+' ? value + operand : value * operand;
    }

    if (mode === 1) {
      for (let row = 0; row < operatorRow; row++) {
        apply(rows[row].slice(start, end).trim());
      }
    } else {
      for (let column = end - 1; column >= start; column--) {
        const digits = [];
        for (let row = 0; row < operatorRow; row++) {
          const digit = rows[row][column];
          if (digit >= '0' && digit <= '9') digits.push(digit);
        }
        apply(digits.join(''));
      }
    }
    total += value;
    start = -1;
  }
  return total;
}