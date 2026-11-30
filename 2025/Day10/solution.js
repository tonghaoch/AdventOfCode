function minimumLightPresses(target, buttons) {
  if (target === 0n) return 0;
  const seen = new Set([0n]);
  let frontier = [0n];
  for (let distance = 1; frontier.length; distance++) {
    const next = [];
    for (const state of frontier) {
      for (const button of buttons) {
        const result = state ^ button;
        if (result === target) return distance;
        if (!seen.has(result)) {
          seen.add(result);
          next.push(result);
        }
      }
    }
    frontier = next;
  }
  throw new Error('Unreachable light pattern');
}

function minimumCounterPresses(levels, wiring) {
  const largest = levels.reduce((a, b) => a > b ? a : b, BigInt(wiring.length));
  const valueBits = BigInt(largest.toString(2).length);
  const width = valueBits + 1n;
  const units = levels.map((_, i) => 1n << (BigInt(i) * width));
  const lowBits = units.reduce((a, b) => a | b, 0n);
  const guards = lowBits << valueBits;
  const target = levels.reduce((sum, level, i) => sum + level * units[i], 0n);
  const buttons = [...new Set(wiring.map(indices => indices.reduce((mask, i) => mask | units[i], 0n)))].filter(mask => mask !== 0n);

  // Group possible odd-press subsets by the parity of their counter increments.
  const groups = new Map();
  function enumerate(index, increments, cost) {
    if (index === buttons.length) {
      const parity = increments & lowBits;
      if (!groups.has(parity)) groups.set(parity, new Map());
      const group = groups.get(parity);
      const old = group.get(increments);
      if (old === undefined || cost < old) group.set(increments, cost);
      return;
    }
    enumerate(index + 1, increments, cost);
    const added = increments + buttons[index];
    if ((((target | guards) - added) & guards) === guards) {
      enumerate(index + 1, added, cost + 1n);
    }
  }
  enumerate(0, 0n, 0n);

  const memo = new Map([[0n, 0n]]);
  function minimum(state) {
    if (memo.has(state)) return memo.get(state);
    let best = null;
    const group = groups.get(state & lowBits);
    if (group) {
      for (const [increments, cost] of group) {
        const difference = (state | guards) - increments;
        if ((difference & guards) !== guards) continue;
        // Each lane is even, so the shift halves all counters independently.
        const rest = minimum((difference ^ guards) >> 1n);
        if (rest === null) continue;
        const candidate = cost + 2n * rest;
        if (best === null || candidate < best) best = candidate;
      }
    }
    memo.set(state, best);
    return best;
  }
  const result = minimum(target);
  if (result === null) throw new Error('Unreachable counter levels');
  return result;
}

export function solve(input, part) {
  const mode = Number(part);
  if (mode !== 1 && mode !== 2) throw new Error('Unsupported part');
  let total = 0n;
  for (const rawLine of input.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    const wiring = Array.from(line.matchAll(/\(([^)]*)\)/g), match => (match[1].match(/\d+/g) ?? []).map(Number));
    if (mode === 1) {
      const diagram = line.slice(1, line.indexOf(']'));
      let target = 0n;
      for (let i = 0; i < diagram.length; i++) {
        if (diagram[i] === '#') target |= 1n << BigInt(i);
      }
      const buttons = wiring.map(indices => indices.reduce((mask, i) => mask | (1n << BigInt(i)), 0n));
      total += BigInt(minimumLightPresses(target, buttons));
    } else {
      const levels = line.match(/\{([^}]*)\}/)[1].split(',').map(BigInt);
      total += minimumCounterPresses(levels, wiring);
    }
  }
  return total <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(total) : total.toString();
}