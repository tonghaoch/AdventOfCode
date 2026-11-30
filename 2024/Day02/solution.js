function firstInvalidStep(levels, rising, skip = -1) {
  let previous;
  for (let i = 0; i < levels.length; i++) {
    if (i === skip) continue;
    const current = levels[i];
    if (previous !== undefined) {
      const step = rising ? current - previous : previous - current;
      if (step < 1n || step > 3n) return i;
    }
    previous = current;
  }
  return -1;
}

function fitsDirection(levels, rising, allowRemoval) {
  const end = firstInvalidStep(levels, rising);
  if (end === -1) return true;
  if (!allowRemoval) return false;
  return firstInvalidStep(levels, rising, end - 1) === -1 ||
    firstInvalidStep(levels, rising, end) === -1;
}

export function solve(input, part = 1) {
  const selectedPart = Number(part);
  if (selectedPart !== 1 && selectedPart !== 2) throw new RangeError('Unsupported part');
  const allowRemoval = selectedPart === 2;
  let count = 0;
  for (const line of input.split(/\r?\n/)) {
    const report = line.trim();
    if (!report) continue;
    const levels = report.split(/\s+/).map(BigInt);
    if (fitsDirection(levels, true, allowRemoval) || fitsDirection(levels, false, allowRemoval)) count++;
  }
  return count;
}