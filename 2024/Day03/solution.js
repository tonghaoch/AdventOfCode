export function solve(input, part) {
  const instruction = /mul\(([0-9]{1,3}),([0-9]{1,3})\)|do\(\)|don't\(\)/g;
  const useControls = Number(part) === 2;
  let enabled = true;
  let total = 0n;

  for (const [token, left, right] of input.matchAll(instruction)) {
    if (token === 'do()') {
      enabled = true;
    } else if (token === "don't()") {
      enabled = false;
    } else if (!useControls || enabled) {
      total += BigInt(left) * BigInt(right);
    }
  }
  return total;
}