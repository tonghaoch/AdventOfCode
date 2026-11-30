function compactBlocks(runs) {
  const blocks = [];
  const free = -1;
  for (let run = 0; run < runs.length; run++) {
    const length = Number(runs[run]);
    const id = run % 2 === 0 ? run / 2 : free;
    for (let offset = 0; offset < length; offset++) blocks.push(id);
  }

  let left = 0;
  let right = blocks.length - 1;
  while (left < right) {
    if (blocks[left] !== free) {
      left++;
    } else if (blocks[right] === free) {
      right--;
    } else {
      blocks[left++] = blocks[right];
      blocks[right--] = free;
    }
  }

  let checksum = 0n;
  for (let position = 0; position < blocks.length && blocks[position] !== free; position++) {
    checksum += BigInt(position) * BigInt(blocks[position]);
  }
  return checksum;
}

function compactFiles(runs) {
  const files = [];
  const gaps = [];
  let position = 0;
  for (let run = 0; run < runs.length; run++) {
    const length = Number(runs[run]);
    if (run % 2 === 0) {
      files.push({ start: position, length });
    } else if (length > 0) {
      const previous = gaps[gaps.length - 1];
      if (previous && previous.start + previous.length === position) {
        previous.length += length;
      } else {
        gaps.push({ start: position, length });
      }
    }
    position += length;
  }

  const cursor = Array(10).fill(0);
  let checksum = 0n;
  for (let id = files.length - 1; id >= 0; id--) {
    let { start, length } = files[id];
    if (length === 0) continue;

    let index = cursor[length];
    while (index < gaps.length && gaps[index].length < length) index++;
    cursor[length] = index;
    const gap = gaps[index];
    if (gap && gap.start < start) {
      start = gap.start;
      gap.start += length;
      gap.length -= length;
    }

    const count = BigInt(length);
    const positionSum = count * (2n * BigInt(start) + count - 1n) / 2n;
    checksum += BigInt(id) * positionSum;
  }
  return checksum;
}

export function solve(input, part) {
  const runs = input.trim();
  if (Number(part) === 1) return compactBlocks(runs);
  if (Number(part) === 2) return compactFiles(runs);
  throw new RangeError('Unsupported part');
}