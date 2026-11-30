function canReach(target, operands, allowConcatenation) {
  const failed = operands.map(() => new Set());
  const scales = allowConcatenation
    ? operands.map(value => 10n ** BigInt(value.toString().length))
    : null;

  function matches(index, goal) {
    if (index === 0) return goal === operands[0];
    if (failed[index].has(goal)) return false;

    const last = operands[index];
    if (last === 0n && goal === 0n) return true;
    if (last !== 0n && goal % last === 0n && matches(index - 1, goal / last)) return true;
    if (scales !== null) {
      const scale = scales[index];
      if (goal % scale === last && matches(index - 1, goal / scale)) return true;
    }
    if (goal >= last && matches(index - 1, goal - last)) return true;

    failed[index].add(goal);
    return false;
  }

  return matches(operands.length - 1, target);
}

export function solve(input, part = 1) {
  const mode = Number(part);
  if (mode !== 1 && mode !== 2) throw new RangeError('Unsupported part');
  let total = 0n;
  for (const line of input.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const [targetText, operandText] = line.split(':');
    const target = BigInt(targetText.trim());
    const operands = operandText.trim().split(/\s+/).map(BigInt);
    if (canReach(target, operands, mode === 2)) total += target;
  }
  return total.toString();
}
