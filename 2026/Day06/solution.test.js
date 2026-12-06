import test from 'node:test';
import assert from 'node:assert/strict';
import { solve } from './solution.js';

test('returns the exact center ID even with a repeated wire', () => {
  const center = '9007199254740995';
  const input = [`12-11,13,${center}`, `14-11,17,${center}`, `16-13,19,${center}`, `18-17,19,${center}`, '11-12'].join('\r\n');
  assert.equal(solve(input, 1), center);
});

test('orients a translated square independently of wire listing order', () => {
  // Rows run west from x = 58; columns run south from y = 60.
  function id(row, column) {
    const x = 58 - row;
    const y = 60 - column;
    if (x === 47 && y === 30) return 1;
    if (x === 29 && y === 59) return 2;
    if (x === 56 && y === 35) return 3;
    if (row === 1 && column === 0) return 2026;
    return 3000 + row * 31 + column;
  }
  const lines = [];
  for (let row = 0; row < 31; row++) {
    for (let column = 0; column < 31; column++) {
      const next = [];
      if (row < 30) next.push(id(row + 1, column));
      if (column < 30) next.push(id(row, column + 1));
      if (next.length) lines.push(`${id(row, column)}-${next.join(',')}`);
    }
  }
  assert.equal(solve(lines.join('\n'), 2), '57,60');
  assert.equal(solve(lines.reverse().join('\n'), 2), '57,60');
});