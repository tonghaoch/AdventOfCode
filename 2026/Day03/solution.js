function countBits(word) {
  word -= (word >>> 1) & 0x55555555;
  word = (word & 0x33333333) + ((word >>> 2) & 0x33333333);
  word = (word + (word >>> 4)) & 0x0f0f0f0f;
  return Math.imul(word, 0x01010101) >>> 24;
}

function shiftedWord(row, index, shift) {
  if (shift === 0) return row[index];
  return (row[index] >>> shift) | (row[index + 1] << (32 - shift));
}

export function solve(input, part) {
  const rotated = Number(part) === 2;
  if (!rotated && Number(part) !== 1) throw new RangeError('Unsupported part');
  const lines = input.trim().split(/\r?\n/);
  const height = lines.length;
  const width = lines[0].length;
  const columns = [];
  const rows = lines.map(line => {
    const words = new Uint32Array(Math.ceil(width / 32) + 1);
    const trees = [];
    for (let x = 0; x < width; x++) {
      if (line[x] !== '#') continue;
      words[x >>> 5] |= 1 << (x & 31);
      trees.push(x);
    }
    columns.push(trees);
    return words;
  });

  let total = 0n;
  for (let span = 1; span < Math.min(width, height); span++) {
    const wordLimit = Math.ceil((width - span) / 32);
    const orientations = rotated ? span : 1;
    for (let top = 0; top + span < height; top++) {
      const bottom = top + span;
      if (!columns[top].length || !columns[bottom].length) continue;
      let matches = 0;
      if (rotated && columns[top].length * columns[bottom].length <= orientations * wordLimit) {
        // Opposite corners determine the orientation without trying every angle.
        for (const upper of columns[top]) {
          for (const lower of columns[bottom]) {
            const twiceDrop = span + upper - lower;
            if (twiceDrop < 0 || twiceDrop >= 2 * span || twiceDrop % 2 !== 0) continue;
            const drop = twiceDrop / 2;
            const left = upper - drop;
            if (left < 0 || left + span >= width) continue;
            if (lines[bottom - drop][left] === '#' && lines[top + drop][left + span] === '#') matches++;
          }
        }
      } else {
        for (let drop = 0; drop < orientations; drop++) {
          const run = span - drop;
          const leftRow = rows[top + run];
          const rightRow = rows[top + drop];
          for (let i = 0; i < wordLimit; i++) {
            let mask = leftRow[i] & shiftedWord(rightRow, i + (span >>> 5), span & 31);
            if (!mask) continue;
            mask &= shiftedWord(rows[top], i + (drop >>> 5), drop & 31);
            mask &= shiftedWord(rows[bottom], i + (run >>> 5), run & 31);
            matches += countBits(mask >>> 0);
          }
        }
      }
      total += BigInt(matches);
    }
  }
  return total;
}