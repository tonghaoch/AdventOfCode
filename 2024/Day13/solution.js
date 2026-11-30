function allowed(count, limit) {
  return count >= 0n && (limit === null || count <= limit);
}

// Return a divisor and coefficients such that u * x + v * y = divisor.
function bezout(u, v) {
  let x = 1n, nextX = 0n, y = 0n, nextY = 1n;
  while (v !== 0n) {
    const quotient = u / v;
    [u, v] = [v, u % v];
    [x, nextX] = [nextX, x - quotient * nextX];
    [y, nextY] = [nextY, y - quotient * nextY];
  }
  return [u, x, y];
}

function floorDivide(value, positiveDivisor) {
  const quotient = value / positiveDivisor;
  return value % positiveDivisor < 0n ? quotient - 1n : quotient;
}

function parallelCost(u, v, target, limit) {
  const [divisor, x, y] = bezout(u, v);
  if (target % divisor !== 0n) return 0n;
  const scale = target / divisor;
  const a = x * scale, b = y * scale;
  const stepA = v / divisor, stepB = -u / divisor;

  // Intersect the bounds on k for counts a + k * stepA and b + k * stepB.
  let lower = null, upper = null;
  for (const [base, step] of [[a, stepA], [b, stepB]]) {
    let minimum = null, maximum = null;
    if (step > 0n) {
      minimum = -floorDivide(base, step);
      if (limit !== null) maximum = floorDivide(limit - base, step);
    } else if (step < 0n) {
      maximum = floorDivide(base, -step);
      if (limit !== null) minimum = -floorDivide(limit - base, -step);
    } else if (!allowed(base, limit)) {
      return 0n;
    }
    if (minimum !== null && (lower === null || minimum > lower)) lower = minimum;
    if (maximum !== null && (upper === null || maximum < upper)) upper = maximum;
  }
  if (lower !== null && upper !== null && lower > upper) return 0n;
  const slope = 3n * stepA + stepB;
  const k = slope < 0n ? upper : lower;
  return 3n * a + b + slope * k;
}

function machineCost(ax, ay, bx, by, x, y, limit) {
  const determinant = ax * by - ay * bx;
  if (determinant !== 0n) {
    const numeratorA = x * by - y * bx;
    const numeratorB = ax * y - ay * x;
    if (numeratorA % determinant !== 0n || numeratorB % determinant !== 0n) return 0n;
    const a = numeratorA / determinant, b = numeratorB / determinant;
    return allowed(a, limit) && allowed(b, limit) ? 3n * a + b : 0n;
  }
  if (ax * y !== ay * x || bx * y !== by * x) return 0n;
  if (ax !== 0n || bx !== 0n) return parallelCost(ax, bx, x, limit);
  if (ay !== 0n || by !== 0n) return parallelCost(ay, by, y, limit);
  return 0n;
}

export function solve(input, part) {
  const mode = Number(part);
  if (mode !== 1 && mode !== 2) throw new RangeError('Unsupported part');
  const offset = mode === 2 ? 10000000000000n : 0n;
  const limit = mode === 1 ? 100n : null;
  let total = 0n;
  for (const block of input.trim().split(/\r?\n\s*\r?\n/)) {
    if (!block) continue;
    const [ax, ay, bx, by, x, y] = block.match(/-?\d+/g).map(BigInt);
    total += machineCost(ax, ay, bx, by, x + offset, y + offset, limit);
  }
  return total;
}