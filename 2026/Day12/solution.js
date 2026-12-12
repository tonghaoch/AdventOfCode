function createGraph() {
  return [];
}

function addNode(graph) {
  graph.push([]);
  return graph.length - 1;
}

function addEdge(graph, a, b, weight) {
  graph[a].push([b, weight]);
  graph[b].push([a, weight]);
}

function shortestDistances(graph, source) {
  const dist = new Float64Array(graph.length).fill(Infinity);
  const queue = [source];
  const inQueue = new Uint8Array(graph.length);
  dist[source] = 0;
  for (let i = 0; i < queue.length; i++) {
    const a = queue[i];
    inQueue[a] = 0;
    for (const [b, weight] of graph[a]) {
      if (dist[a] + weight < dist[b]) {
        dist[b] = dist[a] + weight;
        if (!inQueue[b]) {
          inQueue[b] = 1;
          queue.push(b);
        }
      }
    }
  }
  return dist;
}

function parseRooms(input) {
  const rooms = new Map();
  const sections = input.trim().replace(/\r/g, '').split(/Room "(.)":/).slice(1);
  for (let i = 0; i < sections.length; i += 2) {
    const name = sections[i];
    const grids = sections[i + 1]
      .trim()
      .split(/\n\s*\n/)
      .map(block => block.trim().split('\n').map(line => line.trim()));
    rooms.set(name, grids);
  }
  return rooms;
}

export function solve(input, part = 1) {
  if (Number(part) === 2) {
    throw new RangeError('Part 2 is a final-star completion step, not a computational puzzle.');
  }
  if (Number(part) !== 1) {
    throw new Error('Unsupported part');
  }

  const rooms = parseRooms(input);
  const tiles = new Map();
  const seams = new Map();

  function buildSeam(leftTile, rightTile, side) {
    const key = JSON.stringify([leftTile.key, rightTile.key, side]);
    if (seams.has(key)) return seams.get(key);

    const opposite = side ^ 1;
    const graph = createGraph();
    const offset = leftTile.keep.length + rightTile.keep.length;
    const totalNodes = offset + leftTile.dead[side].length + rightTile.dead[opposite].length;
    for (let i = 0; i < totalNodes; i++) addNode(graph);

    const convert = (nodeIndex, isRight) => {
      if (isRight) {
        return nodeIndex < rightTile.keep.length
          ? leftTile.keep.length + nodeIndex
          : offset + leftTile.dead[side].length + nodeIndex - rightTile.keep.length;
      }
      return nodeIndex < leftTile.keep.length
        ? nodeIndex
        : offset + nodeIndex - leftTile.keep.length;
    };

    for (const [tile, edgeSide, isRight] of [[leftTile, side, false], [rightTile, opposite, true]]) {
      for (const [u, v, weight] of tile.local[edgeSide]) {
        addEdge(graph, convert(tile.keep.length + u, isRight), convert(tile.keep.length + v, isRight), weight);
      }
    }

    const leftPorts = new Map(leftTile.raw[side]);
    const rightPorts = new Map(rightTile.raw[opposite]);
    if (!leftTile.height) {
      for (const [pos, nodeIndex] of leftPorts) {
        if (rightPorts.has(pos)) {
          addEdge(graph, convert(nodeIndex, false), convert(rightPorts.get(pos), true), 1);
        }
      }
    } else {
      for (let i = 0; i < leftTile.size; i++) {
        const subLeft = leftTile.children[side === 1 ? (i + 1) * leftTile.size - 1 : (leftTile.size - 1) * leftTile.size + i].tile;
        const subRight = rightTile.children[side === 1 ? i * rightTile.size : i].tile;
        const mapped = new Map();
        for (const [pos, nodeIndex] of subLeft.live[side]) {
          mapped.set(nodeIndex, convert(leftPorts.get(i * subLeft.width + pos), false));
        }
        for (const [pos, nodeIndex] of subRight.live[opposite]) {
          mapped.set(subLeft.keep.length + nodeIndex, convert(rightPorts.get(i * subRight.width + pos), true));
        }
        for (const [u, v, weight] of buildSeam(subLeft, subRight, side)) {
          addEdge(graph, mapped.get(u), mapped.get(v), weight);
        }
      }
    }

    const edges = [];
    for (let u = 0; u < offset; u++) {
      if (!graph[u].length) continue;
      const dist = shortestDistances(graph, u);
      for (let v = u + 1; v < offset; v++) {
        if (Number.isFinite(dist[v])) edges.push([u, v, dist[v]]);
      }
    }
    seams.set(key, edges);
    return edges;
  }

  function buildTile(roomName, height, flags) {
    const key = JSON.stringify([roomName, height, flags]);
    if (tiles.has(key)) return tiles.get(key);

    const graph = createGraph();
    const sides = [[], [], [], []];
    const special = [];
    const children = [];
    const grid = rooms.get(roomName)[height ? 0 : 1];
    const size = grid.length;

    const start = (flags & 1) ? addNode(graph) : -1;
    const end = (flags & 2) ? addNode(graph) : -1;
    if (start >= 0) special.push(start);
    if (end >= 0) special.push(end);

    if (!height) {
      const cells = grid.map(row => Array.from(row, ch => (ch === '.' ? addNode(graph) : -1)));
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const cell = cells[y][x];
          if (cell < 0) continue;
          if (x && cells[y][x - 1] >= 0) addEdge(graph, cell, cells[y][x - 1], 1);
          if (y && cells[y - 1][x] >= 0) addEdge(graph, cell, cells[y - 1][x], 1);
          if (x === 0) {
            if (start >= 0) addEdge(graph, start, cell, 0);
            else sides[0].push([y, cell]);
          }
          if (x === size - 1) {
            if (end >= 0) addEdge(graph, end, cell, 0);
            else sides[1].push([y, cell]);
          }
          if (y === 0) sides[2].push([x, cell]);
          if (y === size - 1) sides[3].push([x, cell]);
        }
      }
    } else {
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const childFlags = (x === 0 ? (flags & 1) : 0) | (x === size - 1 ? (flags & 2) : 0);
          const childTile = buildTile(grid[y][x], height - 1, childFlags);
          const ids = childTile.keep.map(() => addNode(graph));
          const child = { tile: childTile, ids };
          children.push(child);

          for (const [a, b, weight] of childTile.edges) {
            addEdge(graph, ids[a], ids[b], weight);
          }
          if (childTile.start >= 0) addEdge(graph, start, ids[childTile.start], 0);
          if (childTile.end >= 0) addEdge(graph, end, ids[childTile.end], 0);

          const onEdge = [x === 0, x === size - 1, y === 0, y === size - 1];
          for (let side = 0; side < 4; side++) {
            if (!onEdge[side]) continue;
            const offset = (side < 2 ? y : x) * childTile.width;
            for (const [pos, nodeIndex] of childTile.live[side]) {
              sides[side].push([offset + pos, ids[nodeIndex]]);
            }
          }

          const join = (other, side) => {
            const seamEdges = buildSeam(other.tile, childTile, side);
            const combined = [...other.ids, ...ids];
            for (const [a, b, weight] of seamEdges) {
              addEdge(graph, combined[a], combined[b], weight);
            }
          };
          if (x > 0) join(children.at(-2), 1);
          if (y > 0) join(children[children.length - 1 - size], 3);
        }
      }
    }

    const ports = new Map();
    for (let side = 0; side < 4; side++) {
      for (const [, nodeId] of sides[side]) {
        ports.set(nodeId, (ports.get(nodeId) || 0) | (1 << side));
      }
    }
    for (const nodeId of special) ports.set(nodeId, 16);

    const seen = new Set();
    const keep = [];
    const index = new Map();
    const edges = [];
    const local = [[], [], [], []];
    const dead = [[], [], [], []];

    for (const seed of ports.keys()) {
      if (seen.has(seed)) continue;
      const stack = [seed];
      const componentPorts = [];
      let mask = 0;
      seen.add(seed);

      while (stack.length) {
        const a = stack.pop();
        if (ports.has(a)) {
          componentPorts.push(a);
          mask |= ports.get(a);
        }
        for (const [b] of graph[a]) {
          if (!seen.has(b)) {
            seen.add(b);
            stack.push(b);
          }
        }
      }

      const singleSide = mask < 16 && !(mask & (mask - 1));
      const side = Math.log2(mask);
      const base = singleSide ? dead[side].length : keep.length;

      for (let i = 0; i < componentPorts.length; i++) {
        const a = componentPorts[i];
        if (singleSide) {
          dead[side].push(a);
        } else {
          index.set(a, keep.length);
          keep.push(a);
        }
        if (i + 1 < componentPorts.length) {
          const dist = shortestDistances(graph, a);
          for (let j = i + 1; j < componentPorts.length; j++) {
            const target = singleSide ? local[side] : edges;
            target.push([base + i, base + j, dist[componentPorts[j]]]);
          }
        }
      }
    }

    const live = sides.map(row =>
      row.filter(([, nodeId]) => index.has(nodeId)).map(([pos, nodeId]) => [pos, index.get(nodeId)]),
    );
    const raw = sides.map((row, side) => {
      const deadIndex = new Map(dead[side].map((nodeId, i) => [nodeId, i + keep.length]));
      return row.map(([pos, nodeId]) => [pos, index.get(nodeId) ?? deadIndex.get(nodeId)]);
    });

    const tile = {
      key,
      height,
      size,
      children,
      keep,
      edges,
      live,
      raw,
      local,
      dead,
      start: index.get(start) ?? -1,
      end: index.get(end) ?? -1,
      width: size * (height ? children[0].tile.width : 1),
    };
    tiles.set(key, tile);
    return tile;
  }

  const rootTile = buildTile('T', 9, 3);
  for (const [a, b, weight] of rootTile.edges) {
    if ((a === rootTile.start && b === rootTile.end) || (b === rootTile.start && a === rootTile.end)) {
      return weight;
    }
  }
  return -1;
}
