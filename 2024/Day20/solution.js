export function solve(input, part) {
  const radius = Number(part) === 1 ? 2 : Number(part) === 2 ? 20 : 0;
  if (!radius) throw new RangeError('Unsupported part');

  const rows = input.trim().split(/\r?\n/);
  const width = rows[0].length;
  const height = rows.length;
  const cells = rows.join('');
  const start = cells.indexOf('S');
  const finish = cells.indexOf('E');
  const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  function distances(source) {
    const distance = new Int32Array(cells.length).fill(-1);
    const queue = [source];
    distance[source] = 0;
    for (let head = 0; head < queue.length; head++) {
      const current = queue[head];
      const x = current % width;
      const y = Math.floor(current / width);
      for (const [dx, dy] of directions) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
        const next = ny * width + nx;
        if (cells[next] === '#' || distance[next] !== -1) continue;
        distance[next] = distance[current] + 1;
        queue.push(next);
      }
    }
    return distance;
  }

  const fromStart = distances(start);
  const toFinish = distances(finish);
  const timeLimit = fromStart[finish] - 100;
  let count = 0;
  for (let entry = 0; entry < cells.length; entry++) {
    const prefix = fromStart[entry];
    if (prefix < 0) continue;
    const reach = Math.min(radius, timeLimit - prefix);
    if (reach < 2) continue;
    const x = entry % width;
    const y = Math.floor(entry / width);
    for (let ny = Math.max(0, y - reach); ny <= Math.min(height - 1, y + reach); ny++) {
      const vertical = Math.abs(ny - y);
      const horizontalReach = reach - vertical;
      const left = Math.max(0, x - horizontalReach);
      const right = Math.min(width - 1, x + horizontalReach);
      for (let nx = left; nx <= right; nx++) {
        const duration = vertical + Math.abs(nx - x);
        const suffix = toFinish[ny * width + nx];
        if (duration >= 2 && suffix >= 0 && prefix + duration + suffix <= timeLimit) count++;
      }
    }
  }
  return count;
}
