export function solve(input, part) {
  const forward = new Map();
  for (const line of input.split(/\r?\n/)) {
    const edge = line.trim();
    if (!edge) continue;
    let [first, second] = edge.split('-');
    if (first > second) [first, second] = [second, first];
    if (!forward.has(first)) forward.set(first, new Set());
    if (!forward.has(second)) forward.set(second, new Set());
    if (first !== second) forward.get(first).add(second);
  }

  if (Number(part) === 1) {
    let count = 0n;
    for (const [first, neighbors] of forward) {
      for (const middle of neighbors) {
        const hasPrefix = first.startsWith('t') || middle.startsWith('t');
        for (const last of forward.get(middle)) {
          if (neighbors.has(last) && (hasPrefix || last.startsWith('t'))) count++;
        }
      }
    }
    return count.toString();
  }
  if (Number(part) !== 2) throw new RangeError('Unsupported part');

  let best = [];
  const clique = [];
  function extend(candidates) {
    if (clique.length > best.length) best = clique.slice();
    for (let i = 0; i < candidates.length; i++) {
      if (clique.length + candidates.length - i <= best.length) break;
      const chosen = candidates[i];
      const neighbors = forward.get(chosen);
      const remaining = [];
      for (let j = i + 1; j < candidates.length; j++) {
        if (neighbors.has(candidates[j])) remaining.push(candidates[j]);
      }
      clique.push(chosen);
      extend(remaining);
      clique.pop();
    }
  }

  for (const first of [...forward.keys()].sort()) {
    const neighbors = forward.get(first);
    if (1 + neighbors.size <= best.length) continue;
    clique.push(first);
    extend([...neighbors].sort());
    clique.pop();
  }
  return best.join(',');
}