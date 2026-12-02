const colors = 'roygbv';

function forwardDistance(current, next) {
  const gap = next - current;
  return BigInt(gap > 0 ? gap : gap + colors.length);
}

export function solve(input, part) {
  const rearrange = Number(part) === 2;
  const counts = Array(colors.length).fill(0n);
  let current = 0;
  let distance = 0n;

  for (const instruction of input) {
    if (/\s/.test(instruction)) continue;
    const next = colors.indexOf(instruction);
    if (next < 0) throw new Error('Unknown waypoint color');
    if (rearrange) {
      counts[next] += 1n;
    } else {
      distance += forwardDistance(current, next);
      current = next;
    }
  }

  if (rearrange) {
    // Visit red first, then scan backward around the cycle.
    for (let offset = 0; offset < colors.length; offset++) {
      const next = (colors.length - offset) % colors.length;
      if (counts[next] === 0n) continue;
      distance += forwardDistance(current, next) + 6n * (counts[next] - 1n);
      current = next;
    }
  }
  return distance.toString();
}