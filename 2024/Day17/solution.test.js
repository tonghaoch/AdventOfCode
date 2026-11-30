import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

function machine(a, b, c, program) {
  return `Register A: ${a}\nRegister B: ${b}\nRegister C: ${c}\n\nProgram: ${program}`;
}

test('jump targets are word offsets', () => {
  assert.equal(solve(machine(83, 0, 0, '5,0,5,4,0,3,3,2,5,3'), 1), '0,3,2,1,3');
});

test('division destinations and literal XOR use the correct operands', () => {
  assert.equal(solve(machine(54, 1, 0, '7,5,6,2,4,7,5,5,1,7,5,5,2,6,5,5'), 1), '6,1,3');
});

test('registers retain low bits beyond safe integer precision', () => {
  assert.equal(solve(machine(9007199254740995n, 0, 0, '5,4,0,1,5,4'), 1), '3,1');
});

test('halting without output produces an empty string', () => {
  assert.equal(solve(machine(1, 2, 3, '3,6,5,1'), 1), '');
});

test('the smallest match has zero in a discarded octal digit', () => {
  const program = '1,6,0,3,5,4,3,0';
  const smallest = 0o34530610n;
  assert.equal(solve(machine(smallest + 7n, 0, 0, program), 1), program);
  assert.equal(BigInt(solve(machine(17, 0, 0, program), 2)), smallest);
});

test('each output can differ from its corresponding octal digit', () => {
  // The loop emits the lowest octal digit XOR 1 before dropping it.
  const program = '2,4,1,1,5,5,0,3,3,0';
  assert.equal(BigInt(solve(machine(0, 6, 2, program), 2)), 0o1221440053n);
});