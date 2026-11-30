export function solve(input, part) {
  const mode = Number(part);
  if (mode !== 1 && mode !== 2) throw new RangeError('Unsupported part');

  const side = 71;
  const cells = side * side;
  const exit = cells - 1;
  const firstFall = new Float64Array(cells).fill(Infinity);
  let count = 0;
  for (const match of input.matchAll(/(\d+),(\d+)/g)) {
    const cell = Number(match[2]) * side + Number(match[1]);
    count++;
    if (firstFall[cell] === Infinity) firstFall[cell] = count;
    if (mode === 1 && count === 1024) break;
  }

  const distance = new Int32Array(cells);
  const queue = new Int32Array(cells);
  function shortestPath(prefix) {
    if (firstFall[0] <= prefix || firstFall[exit] <= prefix) return -1;
    distance.fill(-1);
    distance[0] = 0;
    queue[0] = 0;
    let tail = 1;
    function visit(next, steps) {
      if (distance[next] !== -1 || firstFall[next] <= prefix) return;
      distance[next] = steps;
      queue[tail++] = next;
    }
    for (let head = 0; head < tail; head++) {
      const cell = queue[head];
      if (cell === exit) return distance[cell];
      const x = cell % side;
      const steps = distance[cell] + 1;
      if (x > 0) visit(cell - 1, steps);
      if (x + 1 < side) visit(cell + 1, steps);
      if (cell >= side) visit(cell - side, steps);
      if (cell + side < cells) visit(cell + side, steps);
    }
    return -1;
  }

  if (mode === 1) return shortestPath(count);
  if (shortestPath(count) !== -1) return '';

  let reachable = 0;
  let blocked = count;
  while (blocked - reachable > 1) {
    const middle = Math.floor((reachable + blocked) / 2);
    if (shortestPath(middle) === -1) blocked = middle;
    else reachable = middle;
  }
  const cell = firstFall.indexOf(blocked);
  return `${cell % side},${Math.floor(cell / side)}`;
}
