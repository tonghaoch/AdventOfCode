export function solve(input, part) {
  const mode = Number(part);
  if (mode !== 1 && mode !== 2) throw new RangeError('Unsupported part');
  const rows = input.trimEnd().split(/\r?\n/);
  const width = rows[0].length;
  const stride = width + 2;
  const board = new Uint8Array((rows.length + 2) * stride);
  let start = -1;
  let floorCount = 0;
  for (let row = 0; row < rows.length; row++) {
    for (let column = 0; column < width; column++) {
      const cell = (row + 1) * stride + column + 1;
      const tile = rows[row][column];
      board[cell] = tile === '#' ? 2 : 1;
      if (tile !== '#') floorCount++;
      if (tile === '^') start = cell;
    }
  }
  if (start === -1) throw new Error('Missing guard');

  const steps = [-stride, 1, stride, -1];
  const stamps = new Uint32Array(4 * board.length);
  const visited = new Uint8Array(board.length);
  const route = [];
  let run = 0;
  function loops(blocked) {
    run++;
    let cell = start;
    let facing = 0;
    while (true) {
      const state = 4 * cell + facing;
      if (stamps[state] === run) return true;
      stamps[state] = run;
      if (blocked === -1 && !visited[cell]) {
        visited[cell] = 1;
        route.push(cell);
      }
      const next = cell + steps[facing];
      if (board[next] === 0) return false;
      if (next === blocked || board[next] === 2) facing = (facing + 1) % 4;
      else cell = next;
    }
  }

  const originalLoops = loops(-1);
  if (mode === 1) return route.length;
  let count = originalLoops ? floorCount - route.length : 0;
  for (const cell of route) {
    if (cell !== start && loops(cell)) count++;
  }
  return count;
}
