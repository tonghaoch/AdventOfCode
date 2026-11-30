function makeShape(rows) {
  const cells = [];
  for (let y = 0; y < rows.length; y++) {
    for (let x = 0; x < rows[y].length; x++) {
      if (rows[y][x] === '#') cells.push([x, y]);
    }
  }
  const variants = new Map();
  for (const sign of [1, -1]) {
    let points = cells.map(([x, y]) => [sign * x, y]);
    for (let turn = 0; turn < 4; turn++) {
      const left = Math.min(...points.map(p => p[0]));
      const top = Math.min(...points.map(p => p[1]));
      const normalized = points.map(([x, y]) => [x - left, y - top]);
      normalized.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
      variants.set(JSON.stringify(normalized), {
        points: normalized,
        width: 1 + Math.max(...normalized.map(p => p[0])),
        height: 1 + Math.max(...normalized.map(p => p[1]))
      });
      points = points.map(([x, y]) => [-y, x]);
    }
  }
  return { area: cells.length, variants: [...variants.values()] };
}

function fits(width, height, shapes, counts) {
  if (width > height) [width, height] = [height, width];
  const types = [];
  let pieces = 0, area = 0, slotShort = 1, slotLong = 1;
  for (let i = 0; i < counts.length; i++) {
    if (!counts[i]) continue;
    const shape = shapes[i];
    const variants = shape.variants.filter(v => v.width <= width && v.height <= height);
    if (!variants.length) return false;
    types.push({ count: counts[i], variants });
    pieces += counts[i];
    area += counts[i] * shape.area;
    const v = variants[0];
    slotShort = Math.max(slotShort, Math.min(v.width, v.height));
    slotLong = Math.max(slotLong, Math.max(v.width, v.height));
  }
  const capacity = width * height;
  if (area > capacity) return false;
  const slots = (w, h) => Math.floor(width / w) * Math.floor(height / h);
  if (Math.max(slots(slotShort, slotLong), slots(slotLong, slotShort)) >= pieces) return true;

  const remaining = types.map(type => type.count);
  const moves = [];
  for (const [type, group] of types.entries()) {
    for (const v of group.variants) {
      const anchor = v.points[0][0];
      let mask = 0n;
      for (const [x, y] of v.points) mask |= 1n << BigInt(y * width + x - anchor);
      moves.push({ type, mask, minX: anchor, maxX: width - v.width + anchor, maxY: height - v.height });
    }
  }
  const failed = new Set();
  function search(pos, occupied, left, spare) {
    if (!left) return true;
    while (occupied & 1n) {
      occupied >>= 1n;
      pos++;
    }
    if (pos >= capacity) return false;
    const key = pos + ':' + occupied.toString(36) + ':' + remaining.join(',');
    if (failed.has(key)) return false;
    const x = pos % width, y = Math.floor(pos / width);
    for (const m of moves) {
      if (!remaining[m.type] || x < m.minX || x > m.maxX || y > m.maxY || (occupied & m.mask)) continue;
      remaining[m.type]--;
      const ok = search(pos + 1, (occupied | m.mask) >> 1n, left - 1, spare);
      remaining[m.type]++;
      if (ok) return true;
    }
    if (spare > 0 && search(pos + 1, occupied >> 1n, left, spare - 1)) return true;
    if (failed.size < 100000) failed.add(key);
    return false;
  }
  return search(0, 0n, pieces, capacity - area);
}

export function solve(input, part = 1) {
  if (Number(part) === 2) throw new RangeError('Part 2 is a final-star completion step, not a computational puzzle.');
  if (Number(part) !== 1) throw new Error('Unsupported part');
  const diagrams = [], regions = [];
  let current;
  for (const raw of input.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const header = /^(\d+):$/.exec(line);
    if (header) {
      current = diagrams[Number(header[1])] = [];
    } else if (/^[.#]+$/.test(line)) {
      current.push(line);
    } else {
      const [, w, h, list] = /^(\d+)x(\d+):\s*(.+)$/.exec(line);
      regions.push([Number(w), Number(h), list.trim().split(/\s+/).map(Number)]);
    }
  }
  const shapes = diagrams.map(makeShape);
  let result = 0;
  for (const [width, height, counts] of regions) {
    if (fits(width, height, shapes, counts)) result++;
  }
  return result;
}
