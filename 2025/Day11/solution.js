export function solve(input, part = 1) {
  const mode = Number(part);
  if (mode !== 1 && mode !== 2) throw new RangeError('Unsupported part');
  const start = mode === 1 ? 'you' : 'svr';
  const requiredMask = mode === 1 ? 0 : 3;

  const outputs = new Map();
  for (const rawLine of input.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    const [device, destinations] = line.split(':');
    outputs.set(device.trim(), destinations.trim() ? destinations.trim().split(/\s+/) : []);
  }
  outputs.delete('out');

  // Count incoming edges only within the graph reachable from the start.
  const reachable = [start];
  const incoming = new Map([[start, 0]]);
  for (let index = 0; index < reachable.length; index++) {
    for (const target of outputs.get(reachable[index]) ?? []) {
      if (!incoming.has(target)) reachable.push(target);
      incoming.set(target, (incoming.get(target) ?? 0) + 1);
    }
  }

  const emptyCounts = () => Array(requiredMask + 1).fill(0n);
  const initial = emptyCounts();
  initial[0] = 1n;
  const paths = new Map([[start, initial]]);
  const ready = reachable.filter(device => incoming.get(device) === 0);
  while (ready.length) {
    const device = ready.pop();
    const counts = paths.get(device);
    for (const target of outputs.get(device) ?? []) {
      if (!paths.has(target)) paths.set(target, emptyCounts());
      const next = paths.get(target);
      const bit = mode === 1 ? 0 : target === 'dac' ? 1 : target === 'fft' ? 2 : 0;
      for (let mask = 0; mask <= requiredMask; mask++) {
        next[mask | bit] += counts[mask];
      }
      const remaining = incoming.get(target) - 1;
      incoming.set(target, remaining);
      if (remaining === 0) ready.push(target);
    }
  }
  return (paths.get('out')?.[requiredMask] ?? 0n).toString();
}
