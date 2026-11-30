function compareEdges(a, b) {
  if (a.distance < b.distance) return -1;
  if (a.distance > b.distance) return 1;
  return a.i - b.i || a.j - b.j;
}

function edgeBetween(points, a, b) {
  const dx = points[a][0] - points[b][0];
  const dy = points[a][1] - points[b][1];
  const dz = points[a][2] - points[b][2];
  return { i: Math.min(a, b), j: Math.max(a, b), distance: dx * dx + dy * dy + dz * dz };
}

function circuitProduct(points) {
  const limit = 1000;
  const pairs = [];
  let cutoff = null;
  function trimPairs() {
    if (pairs.length <= limit) return;
    pairs.sort(compareEdges);
    pairs.length = limit;
    cutoff = pairs[limit - 1].distance;
  }
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      const edge = edgeBetween(points, i, j);
      if (cutoff !== null && edge.distance >= cutoff) continue;
      pairs.push(edge);
      if (pairs.length === 2 * limit) trimPairs();
    }
  }
  trimPairs();

  const parent = points.map((_, i) => i);
  const size = points.map(() => 1);
  function root(i) {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  }
  for (const { i, j } of pairs) {
    let a = root(i);
    let b = root(j);
    if (a === b) continue;
    if (size[a] < size[b]) [a, b] = [b, a];
    parent[b] = a;
    size[a] += size[b];
  }
  const sizes = size.filter((_, i) => parent[i] === i).sort((a, b) => b - a);
  return sizes.slice(0, 3).reduce((product, count) => product * BigInt(count), 1n);
}

function finalConnectionProduct(points) {
  if (points.length < 2) throw new RangeError('A connection requires at least two boxes');
  const visited = points.map(() => false);
  const best = points.map(() => null);
  let current = 0;
  let largest = null;
  for (let count = 1; count < points.length; count++) {
    visited[current] = true;
    let next = -1;
    for (let j = 0; j < points.length; j++) {
      if (visited[j]) continue;
      const edge = edgeBetween(points, current, j);
      if (best[j] === null || compareEdges(edge, best[j]) < 0) best[j] = edge;
      if (next === -1 || compareEdges(best[j], best[next]) < 0) next = j;
    }
    if (largest === null || compareEdges(best[next], largest) > 0) largest = best[next];
    current = next;
  }
  return points[largest.i][0] * points[largest.j][0];
}

export function solve(input, part = 1) {
  const points = input.trim().split(/\r?\n/).filter(line => line.trim()).map(line => line.split(',').map(value => BigInt(value.trim())));
  if (Number(part) === 1) return circuitProduct(points).toString();
  if (Number(part) === 2) return finalConnectionProduct(points).toString();
  throw new RangeError('Unsupported part');
}