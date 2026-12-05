function parseButton(label) {
  if (label === 'oct') return value => BigInt(value.toString(8));
  if (label === 'bksp') return value => value / 10n;
  if (label.includes('->')) {
    const [before, after] = label.split('->');
    return value => BigInt(value.toString().replaceAll(before, after));
  }
  if (label.startsWith('*')) {
    const factor = BigInt(label.slice(1));
    return value => value * factor;
  }
  if (label.startsWith('/')) {
    const divisor = BigInt(label.slice(1));
    return value => value / divisor;
  }
  const suffix = BigInt(label);
  const scale = 10n ** BigInt(label.length);
  return value => value * scale + suffix;
}

export function solve(input, part = 1) {
  part = Number(part);
  if (part !== 1 && part !== 2) throw new Error('Unsupported part');
  const buttons = Array.from(input.matchAll(/\[([^\]]+)\]/g), match => parseButton(match[1]));
  const depthLimit = part === 1 ? 3 : Infinity;
  const seen = new Set([0n]);
  let frontier = [0n];
  let sum = 0n;

  for (let depth = 0; depth < depthLimit && frontier.length > 0; depth++) {
    const next = [];
    for (const value of frontier) {
      for (const press of buttons) {
        const result = press(value);
        if (part === 2 && result > 9999n) continue;
        if (seen.has(result)) continue;
        seen.add(result);
        sum += result;
        next.push(result);
      }
    }
    frontier = next;
  }
  return sum.toString();
}