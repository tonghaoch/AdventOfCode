function tileSpan(a, b) {
  return (a >= b ? a - b : b - a) + 1n;
}

function compress(values) {
  const sorted = [...new Set(values)].sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
  const index = new Map();
  let size = 0;
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1n) size++;
    index.set(sorted[i], size++);
  }
  return { index, size };
}

function buildRectangleCheck(tiles) {
  const columns = compress(tiles.map(([x]) => x));
  const rows = compress(tiles.map(([, y]) => y));
  const points = tiles.map(([x, y]) => [columns.index.get(x), rows.index.get(y)]);
  const width = columns.size;
  const height = rows.size;
  const marks = new Uint8Array(width * height);
  for (let i = 0; i < points.length; i++) {
    const [x, y] = points[i];
    const [u, v] = points[(i + 1) % points.length];
    if (y === v) {
      for (let col = Math.min(x, u); col <= Math.max(x, u); col++) marks[y * width + col] |= 1;
    } else {
      const end = Math.max(y, v);
      for (let row = Math.min(y, v); row <= end; row++) {
        const cell = row * width + x;
        marks[cell] |= 1;
        if (row < end) marks[cell] ^= 2;
      }
    }
  }

  const stride = width + 1;
  const prefix = new Float64Array(stride * (height + 1));
  for (let row = 0; row < height; row++) {
    let inside = false;
    let outsideCount = 0;
    for (let col = 0; col < width; col++) {
      const mark = marks[row * width + col];
      if (mark & 2) inside = !inside;
      if (!inside && !(mark & 1)) outsideCount++;
      const above = row * stride + col + 1;
      prefix[above + stride] = prefix[above] + outsideCount;
    }
  }

  return (i, j) => {
    const [x, y] = points[i];
    const [u, v] = points[j];
    const left = Math.min(x, u), right = Math.max(x, u) + 1;
    const top = Math.min(y, v) * stride, bottom = (Math.max(y, v) + 1) * stride;
    return prefix[bottom + right] - prefix[top + right] - prefix[bottom + left] + prefix[top + left] === 0;
  };
}

export function solve(input, part) {
  part = Number(part);
  if (part !== 1 && part !== 2) throw new RangeError('Unsupported part');
  const tiles = input.trim().split(/\r?\n/).filter(line => line.trim() !== '')
    .map(line => line.split(',').map(value => BigInt(value.trim())));
  const allowed = part === 2 ? buildRectangleCheck(tiles) : null;
  let largest = 0n;
  for (let i = 0; i < tiles.length; i++) {
    const [x, y] = tiles[i];
    for (let j = 0; j < i; j++) {
      const [u, v] = tiles[j];
      const area = tileSpan(x, u) * tileSpan(y, v);
      if (area > largest && (!allowed || allowed(i, j))) largest = area;
    }
  }
  return largest;
}