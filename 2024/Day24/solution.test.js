import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('shared signal reaches every input pin despite reverse gate order', () => {
  const input = `hot: 1
cold: 0

mix AND mix -> z03
mix XOR hot -> z02
cold OR mix -> z01
hot AND cold -> z00
hot XOR cold -> mix`;
  assert.equal(String(solve(input, 1)), '10');
});

test('a zero signal still activates downstream gates', () => {
  assert.equal(String(solve('lit: 1\n\nlit XOR lit -> off\noff OR off -> z00', 1)), '0');
});

test('the low bit survives alongside a bit beyond safe integer precision', () => {
  assert.equal(String(solve('on: 1\n\non OR on -> z54\non AND on -> z00', 1)), '18014398509481985');
});

const smallAdder = `x00: 0
y00: 0
x01: 0
y01: 0
x02: 0
y02: 0

y00 XOR x00 -> z00
x00 AND y00 -> carry1
x01 XOR y01 -> prop1
y01 AND x01 -> gen1
carry1 XOR prop1 -> z01
prop1 AND carry1 -> temp1
temp1 OR gen1 -> carry2
y02 XOR x02 -> prop2
x02 AND y02 -> gen2
prop2 XOR carry2 -> z02
carry2 AND prop2 -> temp2
gen2 OR temp2 -> z03`;

function cross(pairs) {
  const renamed = new Map(pairs.flatMap(([a, b]) => [[a, b], [b, a]]));
  return smallAdder.replace(/-> (\w+)/g, (_, name) => '-> ' + (renamed.get(name) ?? name));
}

test('repairs four disjoint swaps without relying on the initialized bits', () => {
  const input = cross([['z00', 'gen1'], ['prop1', 'gen2'], ['z01', 'temp1'], ['z02', 'z03']]);
  assert.equal(solve(input, 2), 'gen1,gen2,prop1,temp1,z00,z01,z02,z03');
});

test('detects an internal swap between gates of the same kind', () => {
  assert.equal(solve(cross([['prop1', 'prop2']]), 2), 'prop1,prop2');
});