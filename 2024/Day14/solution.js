const width = 101;
const height = 103;

function wrap(value, size) {
  const remainder = value % BigInt(size);
  return Number(remainder < 0n ? remainder + BigInt(size) : remainder);
}

function* readRobots(input) {
  const record = /p=(-?\d+),(-?\d+)[ \t]+v=(-?\d+),(-?\d+)/g;
  for (const [, x, y, dx, dy] of input.matchAll(record)) {
    yield {
      x: wrap(BigInt(x), width), y: wrap(BigInt(y), height),
      dx: wrap(BigInt(dx), width), dy: wrap(BigInt(dy), height)
    };
  }
}

function safetyFactor(robots) {
  const counts = [0n, 0n, 0n, 0n];
  for (const robot of robots) {
    const x = (robot.x + 100 * robot.dx) % width;
    const y = (robot.y + 100 * robot.dy) % height;
    if (x === 50 || y === 51) continue;
    counts[Number(x > 50) + 2 * Number(y > 51)]++;
  }
  return counts.reduce((product, count) => product * count, 1n).toString();
}

function pictureTime(robots) {
  const stride = width + 2;
  const seen = new Uint16Array(stride * (height + 2));
  let bestScore = -1;
  let bestTime = 0;
  for (let time = 0; time < width * height; time++) {
    const stamp = time + 1;
    let score = 0;
    for (const robot of robots) {
      const cell = (robot.y + 1) * stride + robot.x + 1;
      if (seen[cell] !== stamp) {
        // Each visible edge is counted when its second endpoint is placed.
        score += Number(seen[cell - 1] === stamp) + Number(seen[cell + 1] === stamp)
          + Number(seen[cell - stride] === stamp) + Number(seen[cell + stride] === stamp);
        seen[cell] = stamp;
      }
      robot.x = (robot.x + robot.dx) % width;
      robot.y = (robot.y + robot.dy) % height;
    }
    if (score > bestScore) {
      bestScore = score;
      bestTime = time;
    }
  }
  return bestTime;
}

export function solve(input, part = 1) {
  if (Number(part) === 1) return safetyFactor(readRobots(input));
  if (Number(part) === 2) return pictureTime(Array.from(readRobots(input)));
  throw new RangeError('Unsupported part');
}
