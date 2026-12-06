function readGraph(input) {
  const graph = new Map();
  function neighbors(id) {
    if (!graph.has(id)) graph.set(id, new Set());
    return graph.get(id);
  }
  for (const raw of input.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const [source, list] = line.split('-');
    const id = source.trim();
    const adjacent = neighbors(id);
    for (const entry of list.split(',')) {
      const target = entry.trim();
      if (!target) continue;
      adjacent.add(target);
      neighbors(target).add(id);
    }
  }
  return graph;
}

function distances(graph, start) {
  const distance = new Map([[start, 0]]);
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const id = queue[head];
    const nextDistance = distance.get(id) + 1;
    for (const next of graph.get(id)) {
      if (distance.has(next)) continue;
      distance.set(next, nextDistance);
      queue.push(next);
    }
  }
  return distance;
}

export function solve(input, part) {
  const graph = readGraph(input);
  const span = Math.sqrt(graph.size) - 1;
  if (span === 0 && Number(part) === 1) return graph.keys().next().value;

  const corners = [];
  for (const [id, adjacent] of graph) {
    if (adjacent.size === 2) corners.push(id);
  }
  if (corners.length !== 4) throw new Error('Expected four grid corners');
  const fromOrigin = distances(graph, corners[0]);
  const sideEnd = corners.find(id => fromOrigin.get(id) === span);
  const fromSideEnd = distances(graph, sideEnd);
  function position(id) {
    const sum = fromOrigin.get(id);
    const x = (sum - fromSideEnd.get(id) + span) / 2;
    return [x, sum - x];
  }

  if (Number(part) === 1) {
    for (const id of graph.keys()) {
      const [x, y] = position(id);
      if (x === span / 2 && y === span / 2) return id;
    }
    throw new Error('No unique center');
  }
  if (Number(part) !== 2) throw new Error('Unsupported part');

  const first = position('1');
  const second = position('2');
  const third = position('3');
  for (const xAxis of [0, 1]) {
    const yAxis = 1 - xAxis;
    for (const xSign of [-1, 1]) {
      for (const ySign of [-1, 1]) {
        const worldX = p => 47 + xSign * (p[xAxis] - first[xAxis]);
        const worldY = p => 30 + ySign * (p[yAxis] - first[yAxis]);
        if (worldX(second) !== 29 || worldY(second) !== 59) continue;
        if (worldX(third) !== 56 || worldY(third) !== 35) continue;
        const target = position('2026');
        return `${worldX(target)},${worldY(target)}`;
      }
    }
  }
  throw new Error('No orientation matches the reference lights');
}