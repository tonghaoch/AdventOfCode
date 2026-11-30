function makeNode() {
  return { children: new Map(), complete: false };
}

function buildTrie(patternLine) {
  const root = makeNode();
  for (const entry of patternLine.split(',')) {
    const pattern = entry.trim();
    if (!pattern) continue;
    let node = root;
    for (const color of pattern) {
      if (!node.children.has(color)) node.children.set(color, makeNode());
      node = node.children.get(color);
    }
    node.complete = true;
  }
  return root;
}

function evaluateDesign(design, root, countWays) {
  const length = design.length;
  const prefixes = countWays ? Array(length + 1).fill(0n) : new Uint8Array(length + 1);
  prefixes[0] = countWays ? 1n : 1;

  for (let start = 0; start < length; start++) {
    if (!prefixes[start]) continue;
    let node = root;
    for (let end = start + 1; end <= length; end++) {
      node = node.children.get(design[end - 1]);
      if (!node) break;
      if (!node.complete) continue;
      if (countWays) {
        prefixes[end] += prefixes[start];
      } else {
        if (end === length) return 1;
        prefixes[end] = 1;
      }
    }
  }
  return prefixes[length];
}

export function solve(input, part = 1) {
  const mode = Number(part);
  if (mode !== 1 && mode !== 2) throw new RangeError('Unsupported part');
  const [patternLine, ...lines] = input.trim().split(/\r?\n/);
  const root = buildTrie(patternLine);
  const countWays = mode === 2;
  let total = countWays ? 0n : 0;
  for (const line of lines) {
    const design = line.trim();
    if (design) total += evaluateDesign(design, root, countWays);
  }
  return total;
}
