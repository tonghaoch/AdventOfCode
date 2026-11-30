function repair(values, gates) {
  const numbered = (names, prefix) => [...names].filter(name => new RegExp('^' + prefix + '\\d+$').test(name)).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
  const outputs = new Set(gates.map(g => g.output));
  const x = numbered(values.keys(), 'x');
  const y = numbered(values.keys(), 'y');
  const z = numbered(outputs, 'z');
  const width = x.length;
  const key = (op, a, b) => a < b ? `${op}:${a}:${b}` : `${op}:${b}:${a}`;
  const byInputs = new Map(gates.map(g => [key(g.operation, g.left, g.right), g.output]));
  const primary = op => x.map((wire, i) => byInputs.get(key(op, wire, y[i])));
  const propagate = primary('XOR');
  const generate = primary('AND');
  const sums = [];
  const merges = [];
  for (const g of gates) {
    if (g.operation === 'OR') merges.push(g);
    if (g.operation !== 'XOR' || !outputs.has(g.left) || !outputs.has(g.right)) continue;
    const helper = byInputs.get(key('AND', g.left, g.right));
    if (helper !== undefined) sums.push({ ...g, helper });
  }

  // Input pins never moved. Their uses restrict the possible labels for each producer.
  const inputNames = rows => new Set(rows.flatMap(g => [g.left, g.right]));
  const sumInputs = inputNames(sums);
  const mergeInputs = inputNames(merges);
  const carryNames = new Set([...sumInputs, z[width]]);
  const sumNames = new Set(z.slice(1, width));
  const allowed = new Map();
  for (let i = 0; i < width; i++) {
    allowed.set(propagate[i], i === 0 ? new Set([z[0]]) : sumInputs);
    allowed.set(generate[i], i !== 0 ? mergeInputs : width === 1 ? new Set([z[1]]) : sumInputs);
  }
  for (const g of sums) {
    allowed.set(g.output, sumNames);
    allowed.set(g.helper, mergeInputs);
  }
  for (const g of merges) allowed.set(g.output, carryNames);
  const misplaced = new Set([...outputs].filter(name => !allowed.get(name)?.has(name)));

  // A binding maps an original output name to its repaired name. Every
  // nonidentity binding immediately commits the reverse binding as well.
  const binding = new Map();
  const trail = [];
  for (let limit = misplaced.size; limit <= 8; limit++) {
    let charged = misplaced.size;
    function bind(from, to) {
      if (binding.has(from)) return binding.get(from) === to;
      if (binding.has(to) || !allowed.get(from)?.has(to) || !allowed.get(to)?.has(from)) return false;
      const extra = from === to ? 0 : 2 - Number(misplaced.has(from)) - Number(misplaced.has(to));
      if (charged + extra > limit) return false;
      charged += extra;
      binding.set(from, to);
      trail.push(from);
      if (from !== to) {
        binding.set(to, from);
        trail.push(to);
      }
      return true;
    }
    function choose(rows, first, second, next) {
      for (const g of rows) {
        for (let reverse = 0; reverse < 2; reverse++) {
          const mark = trail.length, previous = charged;
          if (bind(first, reverse ? g.right : g.left) && bind(second, reverse ? g.left : g.right) && next(g)) return true;
          while (trail.length > mark) binding.delete(trail.pop());
          charged = previous;
        }
      }
      return false;
    }
    function stage(i, carry) {
      if (i === width) return bind(carry, z[i]);
      return choose(sums, propagate[i], carry, sum => bind(sum.output, z[i]) &&
        choose(merges, generate[i], sum.helper, merge => stage(i + 1, merge.output)));
    }
    if (bind(propagate[0], z[0]) && stage(1, generate[0])) {
      return [...binding.keys()].filter(name => binding.get(name) !== name).sort().join(',');
    }
    binding.clear();
    trail.length = 0;
  }
  throw new Error('No ripple-carry repair within the swap budget');
}

export function solve(input, part) {
  const values = new Map();
  const gates = [];
  for (const raw of input.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (line.includes(':')) {
      const [wire, bit] = line.split(/:\s*/);
      values.set(wire, Number(bit));
    } else {
      const [left, operation, right, , output] = line.split(/\s+/);
      gates.push({ left, operation, right, output, pending: 2 });
    }
  }
  if (Number(part) === 2) return repair(values, gates);
  if (Number(part) !== 1) throw new Error('Unsupported part');
  const consumers = new Map();
  for (const gate of gates) {
    for (const wire of [gate.left, gate.right]) {
      if (!consumers.has(wire)) consumers.set(wire, []);
      consumers.get(wire).push(gate);
    }
  }
  const ready = [...values.keys()];
  for (let head = 0; head < ready.length; head++) {
    for (const gate of consumers.get(ready[head]) ?? []) {
      if (--gate.pending !== 0) continue;
      const a = values.get(gate.left), b = values.get(gate.right);
      const bit = gate.operation === 'AND' ? a & b : gate.operation === 'OR' ? a | b : a ^ b;
      values.set(gate.output, bit);
      ready.push(gate.output);
    }
  }
  const bits = [];
  for (const [wire, bit] of values) {
    if (/^z\d+$/.test(wire)) bits[Number(wire.slice(1))] = bit;
  }
  for (let i = 0; i < bits.length; i++) bits[i] ??= 0;
  return BigInt('0b' + (bits.reverse().join('') || '0'));
}