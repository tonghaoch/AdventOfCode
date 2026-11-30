export function solve(input, part) {
  const mode = Number(part);
  if (mode !== 1 && mode !== 2) throw new Error('Unsupported part');
  const rows = input.trimEnd().split(/\r?\n/);
  const width = rows[0].length;
  const tiles = rows.join('');
  const start = tiles.indexOf('S');
  const end = tiles.indexOf('E');
  if (start < 0 || end < 0) throw new Error('Missing endpoint');

  // Headings are east, south, west, north in clockwise order.
  const dx = [1, 0, -1, 0];
  const dy = [0, 1, 0, -1];
  function neighbor(cell, heading) {
    const x = cell % width + dx[heading];
    const y = Math.floor(cell / width) + dy[heading];
    if (x < 0 || x >= width || y < 0 || y >= rows.length || rows[y][x] === '#') return -1;
    return y * width + x;
  }

  const distance = new Float64Array(4 * tiles.length).fill(Infinity);
  const buckets = Array.from({ length: 1001 }, () => []);
  let pending = 0;
  function offer(state, cost) {
    if (cost >= distance[state]) return;
    distance[state] = cost;
    buckets[cost % buckets.length].push(state);
    pending++;
  }

  offer(4 * start, 0);
  let score = 0;
  let best = Infinity;
  while (pending > 0) {
    const bucket = buckets[score % buckets.length];
    if (!bucket.length) {
      score++;
      continue;
    }
    const state = bucket.pop();
    pending--;
    if (distance[state] !== score) continue;
    const cell = Math.floor(state / 4);
    if (cell === end) {
      best = score;
      break;
    }
    const heading = state % 4;
    offer(4 * cell + (heading + 1) % 4, score + 1000);
    offer(4 * cell + (heading + 3) % 4, score + 1000);
    const next = neighbor(cell, heading);
    if (next !== -1) offer(4 * next + heading, score + 1);
  }
  if (!Number.isFinite(best)) throw new Error('No route to the end');
  if (mode === 1) return best;

  const stack = [];
  const visited = new Uint8Array(distance.length);
  function visitAtCost(state, cost) {
    if (!visited[state] && distance[state] === cost) {
      visited[state] = 1;
      stack.push(state);
    }
  }
  for (let heading = 0; heading < 4; heading++) visitAtCost(4 * end + heading, best);

  const seats = new Set();
  while (stack.length) {
    const state = stack.pop();
    const cell = Math.floor(state / 4);
    const heading = state % 4;
    const cost = distance[state];
    seats.add(cell);
    visitAtCost(4 * cell + (heading + 1) % 4, cost - 1000);
    visitAtCost(4 * cell + (heading + 3) % 4, cost - 1000);
    const behind = neighbor(cell, (heading + 2) % 4);
    if (behind !== -1) visitAtCost(4 * behind + heading, cost - 1);
  }
  return seats.size;
}
