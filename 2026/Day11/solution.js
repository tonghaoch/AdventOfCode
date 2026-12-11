export function solve(input, part) {
  const program = input.trim().split(/\r?\n/).map(line => {
    const [, , left, , right, , , test, limit] = line.trim().split(/\s+/);
    const add = left === 'acc';
    return {add, value: BigInt(add ? right : left), test, cut: test ? BigInt(limit) + (test === '>' ? 1n : 0n) : null};
  });
  const target = 2026n;
  if (Number(part) === 1) {
    let acc = target;
    for (const {add, value, test, cut} of program) {
      if (!test || (test === '<' ? acc < cut : acc >= cut)) acc = add ? acc + value : value - acc;
    }
    return acc.toString();
  }
  let bound = target;
  for (const {value} of program) bound += value < 0n ? -value : value;
  // Prefix sums of these jumps count the locations at each accumulator value.
  let jumps = new Map([[-bound, 1n], [bound + 1n, -1n]]);
  for (const {add, value, test, cut} of program) {
    const next = new Map();
    function emit(key, delta, active) {
      if (active && add) key += value;
      if (active && !add) { key = value - key + 1n; delta = -delta; }
      const total = (next.get(key) ?? 0n) + delta;
      if (total) next.set(key, total); else next.delete(key);
    }
    let below = 0n;
    for (const [key, delta] of jumps) {
      const low = test && key < cut;
      if (low) below += delta;
      emit(key, delta, !test || (test === '<' ? low : !low));
    }
    if (below) {
      emit(cut, -below, test === '<');
      emit(cut, below, test === '>');
    }
    jumps = next;
  }
  let count = 0n;
  for (const [key, delta] of jumps) if (key <= target) count += delta;
  return count.toString();
}