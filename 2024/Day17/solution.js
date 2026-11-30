export function solve(input, part = 1) {
  const registers = {};
  for (const [, name, value] of input.matchAll(/Register ([ABC]):\s*(-?\d+)/g)) {
    registers[name] = BigInt(value);
  }
  const text = input.split('Program:')[1].trim();
  const program = text ? text.split(',').map(Number) : [];

  // With a suffix index, compare outputs as they arrive instead of collecting them.
  function run(initialA, suffixIndex = null) {
    let A = initialA;
    let { B, C } = registers;
    let pointer = 0;
    let expected = suffixIndex;
    const output = [];

    function combo(operand) {
      if (operand <= 3) return BigInt(operand);
      if (operand === 4) return A;
      if (operand === 5) return B;
      if (operand === 6) return C;
      throw new RangeError('Reserved combo operand');
    }

    function divideA(operand) {
      const shift = combo(operand);
      return A < 0n ? -((-A) >> shift) : A >> shift;
    }

    while (pointer < program.length) {
      const opcode = program[pointer];
      const operand = program[pointer + 1];
      pointer += 2;
      switch (opcode) {
        case 0: A = divideA(operand); break;
        case 1: B ^= BigInt(operand); break;
        case 2: B = combo(operand) & 7n; break;
        case 3: if (A !== 0n) pointer = operand; break;
        case 4: B ^= C; break;
        case 5: {
          const digit = Number(combo(operand) & 7n);
          if (suffixIndex === null) output.push(digit);
          else if (digit !== program[expected++]) return false;
          break;
        }
        case 6: B = divideA(operand); break;
        case 7: C = divideA(operand); break;
        default: throw new RangeError('Unknown opcode');
      }
    }
    return suffixIndex === null ? output.join(',') : expected === program.length;
  }

  if (part === 1) return run(registers.A);
  if (part !== 2) throw new RangeError('Unsupported part');

  function search(prefix, index) {
    if (index < 0) return prefix > 0n ? prefix : null;
    for (let digit = 0n; digit < 8n; digit++) {
      const candidate = prefix * 8n + digit;
      if (!run(candidate, index)) continue;
      const result = search(candidate, index - 1);
      if (result !== null) return result;
    }
    return null;
  }

  const answer = search(0n, program.length - 1);
  if (answer === null) throw new Error('No matching initial value');
  return answer;
}