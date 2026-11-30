import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

function machine(ax, ay, bx, by, x, y) {
  return `Button A: X+${ax}, Y+${ay}\nButton B: X+${bx}, Y+${by}\nPrize: X=${x}, Y=${y}`;
}

test('part one includes the hundredth press but not the next one', () => {
  assert.equal(solve(machine(1, 2, 2, 1, 300, 300), 1), 400n);
  assert.equal(solve(machine(1, 2, 2, 1, 101, 202), 1), 0n);
  assert.equal(solve(machine(1, 2, 2, 1, 202, 101), 1), 0n);
});

test('part one minimizes parallel costs within both limits', () => {
  assert.equal(solve(machine(1, 1, 1, 1, 140, 140), 1), 220n);
  assert.equal(solve(machine(4, 4, 1, 1, 405, 405), 1), 305n);
});

test('part two shifts both axes and sums only exact nonnegative wins', () => {
  const input = [
    machine(1, 2, 2, 1, 2, 2),
    machine(1, 2, 2, 1, 0, 0),
    machine(2, 1, 3, 1, 0, 0),
    machine(1, 0, 0, 1, 2, 5)
  ].join('\n\n');
  assert.equal(solve(input, 2), 13333333333336n + 40000000000011n);
});

test('part two chooses the cheaper endpoint for parallel moves', () => {
  assert.equal(solve(machine(4, 4, 1, 1, 3, 3), 2), 7500000000003n);
  assert.equal(solve(machine(5, 5, 3, 3, 1, 1), 2), 3333333333335n);
  assert.equal(solve(machine(4, 4, 2, 2, 1, 1), 2), 0n);
  assert.equal(solve(machine(4, 4, 2, 2, 0, 2), 2), 0n);
});