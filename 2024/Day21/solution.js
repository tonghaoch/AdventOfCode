const directions = [['<', -1, 0], ['>', 1, 0], ['^', 0, -1], ['v', 0, 1]];

function buildMoves(rows) {
  const moves = new Map();
  for (const [y, row] of rows.entries()) {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === ' ') continue;
      const neighbors = new Map();
      for (const [arrow, dx, dy] of directions) {
        const next = rows[y + dy]?.[x + dx];
        if (next && next !== ' ') neighbors.set(arrow, next);
      }
      moves.set(row[x], neighbors);
    }
  }
  return moves;
}

const directional = buildMoves([' ^A', '<v>']);
const numeric = buildMoves(['789', '456', '123', ' 0A']);

function buildPressCosts(moves, controllerCosts) {
  const costs = new Map();
  for (const start of moves.keys()) {
    // Each state contains the controlled key followed by the last controller key.
    const pending = new Map([[start + 'A', 0n]]);
    const settled = new Set();
    while (pending.size) {
      let state;
      let distance;
      for (const [candidate, cost] of pending) {
        if (distance === undefined || cost < distance) {
          state = candidate;
          distance = cost;
        }
      }
      pending.delete(state);
      settled.add(state);
      const [position, last] = state;

      // Activation ends this transition; only arrows can continue the walk.
      const pair = start + position;
      const finish = distance + controllerCosts.get(last + 'A');
      if (!costs.has(pair) || finish < costs.get(pair)) costs.set(pair, finish);

      for (const [arrow, next] of moves.get(position)) {
        const nextState = next + arrow;
        if (settled.has(nextState)) continue;
        const step = distance + controllerCosts.get(last + arrow);
        if (!pending.has(nextState) || step < pending.get(nextState)) {
          pending.set(nextState, step);
        }
      }
    }
  }
  return costs;
}

export function solve(input, part) {
  const layers = Number(part) === 1 ? 2 : Number(part) === 2 ? 25 : 0;
  if (!layers) throw new RangeError('Unsupported part');
  let costs = new Map();
  for (const from of directional.keys()) {
    for (const to of directional.keys()) costs.set(from + to, 1n);
  }
  for (let i = 0; i < layers; i++) costs = buildPressCosts(directional, costs);
  const doorCosts = buildPressCosts(numeric, costs);

  let total = 0n;
  for (const code of input.match(/\S+/g) ?? []) {
    let previous = 'A';
    let length = 0n;
    for (const key of code) {
      length += doorCosts.get(previous + key);
      previous = key;
    }
    total += length * BigInt(code.slice(0, -1));
  }
  return total.toString();
}