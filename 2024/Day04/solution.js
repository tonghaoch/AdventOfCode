function hasMasEnds(first, last) {
  return (first === 'M' && last === 'S') || (first === 'S' && last === 'M');
}

export function solve(input, part) {
  const mode = Number(part);
  if (mode !== 1 && mode !== 2) throw new RangeError('Unsupported part');
  const rows = input.trimEnd().split(/\r?\n/);
  let count = 0;

  if (mode === 2) {
    for (let row = 1; row < rows.length - 1; row++) {
      const above = rows[row - 1];
      const below = rows[row + 1];
      for (let col = 1; col < rows[row].length - 1; col++) {
        if (rows[row][col] === 'A' &&
            hasMasEnds(above[col - 1], below[col + 1]) &&
            hasMasEnds(above[col + 1], below[col - 1])) {
          count++;
        }
      }
    }
    return count;
  }

  const word = 'XMAS';
  for (let row = 0; row < rows.length; row++) {
    for (let col = 0; col < rows[row].length; col++) {
      if (rows[row][col] !== word[0]) continue;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          let step = 1;
          while (step < word.length && rows[row + step * dy]?.[col + step * dx] === word[step]) {
            step++;
          }
          if (step === word.length) count++;
        }
      }
    }
  }
  return count;
}
