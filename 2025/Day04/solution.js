export function solve(input, part) {
  const mode = Number(part);
  if (mode !== 1 && mode !== 2) throw new RangeError('Unsupported part');

  const rows = input.trim().split(/\r?\n/);
  const width = rows.reduce((largest, row) => Math.max(largest, row.length), 0);
  const stride = width + 2;
  const degree = new Int8Array((rows.length + 2) * stride).fill(-1);
  const offsets = [-stride - 1, -stride, -stride + 1, -1, 1, stride - 1, stride, stride + 1];

  for (let row = 0; row < rows.length; row++) {
    const start = (row + 1) * stride + 1;
    for (let col = 0; col < rows[row].length; col++) {
      if (rows[row][col] === '@') degree[start + col] = 0;
    }
  }

  const queue = [];
  for (let cell = 0; cell < degree.length; cell++) {
    if (degree[cell] < 0) continue;
    for (const offset of offsets) {
      if (degree[cell + offset] >= 0) degree[cell]++;
    }
    if (degree[cell] < 4) queue.push(cell);
  }
  if (mode === 1) return queue.length;

  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    degree[cell] = -1;
    for (const offset of offsets) {
      const neighbor = cell + offset;
      if (degree[neighbor] < 0) continue;
      degree[neighbor]--;
      if (degree[neighbor] === 3) queue.push(neighbor);
    }
  }
  return queue.length;
}