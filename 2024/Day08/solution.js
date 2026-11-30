function gcd(a, b) {
  while (b !== 0) [a, b] = [b, a % b];
  return a;
}

export function solve(input, part = 1) {
  const mode = Number(part);
  if (mode !== 1 && mode !== 2) throw new RangeError('Unsupported part');

  const rows = input.trimEnd().split(/\r?\n/);
  const height = rows.length;
  const width = rows[0].length;
  const groups = new Map();
  const antinodes = new Set();

  function mark(x, y) {
    if (x < 0 || x >= width || y < 0 || y >= height) return false;
    antinodes.add(y * width + x);
    return true;
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const frequency = rows[y][x];
      if (frequency === '.') continue;
      if (!groups.has(frequency)) groups.set(frequency, []);
      const earlier = groups.get(frequency);

      for (const [px, py] of earlier) {
        const dx = x - px;
        const dy = y - py;
        if (mode === 1) {
          mark(px - dx, py - dy);
          mark(x + dx, y + dy);
          continue;
        }

        const divisor = gcd(Math.abs(dx), Math.abs(dy));
        const stepX = dx / divisor;
        const stepY = dy / divisor;
        let lineX = px;
        let lineY = py;
        while (mark(lineX, lineY)) {
          lineX += stepX;
          lineY += stepY;
        }
        lineX = px - stepX;
        lineY = py - stepY;
        while (mark(lineX, lineY)) {
          lineX -= stepX;
          lineY -= stepY;
        }
      }
      earlier.push([x, y]);
    }
  }
  return antinodes.size;
}