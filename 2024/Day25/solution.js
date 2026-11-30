export function solve(input, part) {
  if (Number(part) !== 1) throw new RangeError('Unsupported part');
  const text = input.trim();
  if (!text) return '0';

  const locks = [];
  const keys = [];
  for (const block of text.split(/\r?\n(?:[ \t]*\r?\n)+/)) {
    const rows = block.split(/\r?\n/);
    const heights = Array(rows[0].length).fill(0);
    for (let row = 1; row < rows.length - 1; row++) {
      for (let column = 0; column < heights.length; column++) {
        if (rows[row][column] === '#') heights[column]++;
      }
    }
    if (rows[0][0] === '#') locks.push(heights);
    else keys.push(heights);
  }

  const interiorHeight = 5;
  let count = 0n;
  for (const lock of locks) {
    for (const key of keys) {
      if (lock.every((height, column) => height + key[column] <= interiorHeight)) count++;
    }
  }
  return count.toString();
}