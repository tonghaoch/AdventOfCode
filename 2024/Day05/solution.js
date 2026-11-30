function repairOrder(pages, successors, remaining) {
  const order = [];
  for (let i = 0; i < pages.length; i++) {
    if (remaining[i] === 0) order.push(i);
  }
  for (let head = 0; head < order.length; head++) {
    for (const next of successors[order[head]]) {
      if (--remaining[next] === 0) order.push(next);
    }
  }
  if (order.length !== pages.length) throw new Error('Conflicting rules in update');
  return order.map(index => pages[index]);
}

export function solve(input, part) {
  part = Number(part);
  if (part !== 1 && part !== 2) throw new RangeError('Unsupported part');
  const rules = [];
  let total = 0n;
  for (const rawLine of input.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.includes('|')) {
      rules.push(line.split('|').map(page => page.trim()));
      continue;
    }

    const pages = line.split(',').map(page => page.trim());
    const position = new Map(pages.map((page, index) => [page, index]));
    const successors = pages.map(() => []);
    const remaining = pages.map(() => 0);
    let valid = true;
    for (const [before, after] of rules) {
      const from = position.get(before);
      const to = position.get(after);
      if (from === undefined || to === undefined) continue;
      if (from >= to) valid = false;
      successors[from].push(to);
      remaining[to]++;
    }

    const middle = Math.floor(pages.length / 2);
    if (part === 1 && valid) total += BigInt(pages[middle]);
    if (part === 2 && !valid) {
      const ordered = repairOrder(pages, successors, remaining);
      total += BigInt(ordered[middle]);
    }
  }
  return total.toString();
}
