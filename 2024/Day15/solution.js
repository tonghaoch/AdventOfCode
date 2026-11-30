const WALL = -2;
const EMPTY = -1;

export function solve(input, part = 1) {
  const mode = Number(part);
  if (mode !== 1 && mode !== 2) throw new RangeError('Unsupported part');
  const boxWidth = mode;
  const separator = /\r?\n[ \t]*\r?\n/.exec(input);
  const mapEnd = separator?.index ?? input.length;
  const rows = input.slice(0, mapEnd).trimEnd().split(/\r?\n/);
  const stride = rows[0].length * boxWidth + 2;
  const cells = new Array((rows.length + 2) * stride).fill(WALL);
  let robot;

  for (let row = 0; row < rows.length; row++) {
    for (let column = 0; column < rows[row].length; column++) {
      const tile = rows[row][column];
      const left = (row + 1) * stride + 1 + column * boxWidth;
      if (tile === '#') continue;
      cells.fill(tile === 'O' ? left : EMPTY, left, left + boxWidth);
      if (tile === '@') robot = left;
    }
  }

  function push(firstBox, step) {
    const moving = new Set([firstBox]);
    // Set iteration also visits boxes added while checking destinations.
    for (const left of moving) {
      for (let offset = 0; offset < boxWidth; offset++) {
        const occupant = cells[left + offset + step];
        if (occupant === WALL) return false;
        if (occupant >= 0) moving.add(occupant);
      }
    }
    for (const left of moving) cells.fill(EMPTY, left, left + boxWidth);
    for (const left of moving) {
      const destination = left + step;
      cells.fill(destination, destination, destination + boxWidth);
    }
    return true;
  }

  const steps = { '^': -stride, 'v': stride, '<': -1, '>': 1 };
  for (let i = mapEnd + (separator?.[0].length ?? 0); i < input.length; i++) {
    const step = steps[input[i]];
    if (!step) continue;
    const next = robot + step;
    const occupant = cells[next];
    if (occupant === EMPTY || (occupant >= 0 && push(occupant, step))) robot = next;
  }

  let total = 0n;
  for (let index = 0; index < cells.length; index++) {
    if (cells[index] !== index) continue;
    const row = Math.floor(index / stride) - 1;
    const column = index % stride - 1;
    total += BigInt(100 * row + column);
  }
  return total.toString();
}
