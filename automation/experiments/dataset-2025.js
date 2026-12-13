import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { output } from '../output.js';
import { fileURLToPath } from 'node:url';
import { jsonRead, jsonWrite } from '../runtime.js';
import { load } from 'cheerio';

export const root = fileURLToPath(new URL('../../', import.meta.url));
export const dataDir = path.join(root, '.aoc/datasets/2025-v2');
export const hash = value => createHash('sha256').update(value).digest('hex');
export const protocolPath = path.join(root, 'benchmarks/2025-protocol.json');
const referenceBase = 'https://raw.githubusercontent.com/fornwall/advent-of-code/b5d0e7174867376590824db91057aac21f11f8f4/crates/core/src/year2025';
const statementBase = 'https://raw.githubusercontent.com/jtreeves/advent_of_code_2025/b35f2ec0126e814d46dec2f8630532dd7a83aa4e/days';

export function extractStatement(markdown, part) {
  const sections = [...markdown.matchAll(/^## Part ([12])\s*\r?$/gm)];
  const index = sections.findIndex(m => Number(m[1]) === part);
  if (index < 0) throw new Error(`Missing Part ${part}`);
  const section = markdown.slice(sections[index].index, sections[index + 1]?.index ?? markdown.length);
  const match = section.match(/^### Problem\s*\r?\n([\s\S]*?)^### Solution\s*\r?$/m);
  if (!match || match[1].trim().length < 100) throw new Error('Missing or incomplete statement boundary');
  const text = match[1].trim();
  if (/^#{1,3} (?:Solution|Analysis|Approach|Answer)/mi.test(text)) throw new Error('Unexpected reference material in statement');
  return text;
}
export function extractAnswer(source, part) {
  const name = part === 1 ? 'one' : 'two';
  const matches = [...source.matchAll(new RegExp(`test_part_${name}(?:_no_allocations)?!\\(real_input\\s*=>\\s*([\\d_]+)\\)`, 'g'))];
  if (matches.length !== 1) throw new Error('Expected exactly one matching real-input assertion');
  return matches[0][1].replaceAll('_', '');
}
async function download(url, file) {
  try { return await readFile(file, 'utf8'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(30000), headers: { 'User-Agent': 'github.com/MichaelCTH/AdventOfCode dataset-evaluation' } });
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`);
  const text = await response.text();
  await writeFile(file, text, { mode: 0o600 });
  return text;
}
export async function prepareDataset() {
  const protocol = await jsonRead(protocolPath);
  const cases = [], problems = [];
  await mkdir(dataDir, { recursive: true });
  for (let day = 1; day <= 12; day++) {
    const dir = path.join(dataDir, String(day)), dd = String(day).padStart(2, '0');
    await mkdir(dir, { recursive: true });
    try {
      const inputUrl = `${referenceBase}/day${dd}_input.txt`, referenceUrl = `${referenceBase}/day${dd}.rs`, statementUrl = `${statementBase}/day_${dd}/README.md`;
      const input = await download(inputUrl, path.join(dir, 'input.txt'));
      const reference = await download(referenceUrl, path.join(dir, 'reference.rs'));
      const markdown = await download(statementUrl, path.join(dir, 'source.md'));
      const officialUrl = `https://adventofcode.com/2025/day/${day}`;
      const officialHtml = await download(officialUrl, path.join(dir, 'official.html'));
      const official = load(officialHtml)('article.day-desc').first().toString();
      if (!official) throw new Error('Missing official Part 1 article');
      await new Promise(resolve => setTimeout(resolve, 3000));
      for (const part of day === 12 ? [1] : [1, 2]) {
        const statement = part === 1 ? official : extractStatement(markdown, part);
        const expected = extractAnswer(reference, part);
        // Day 1 mirror was inspected for all rules, example, and large-rotation warning.
        // Other Part 2 mirrors may be incomplete rewrites: never auto-admit them.
        const ready = part === 1 || day === 1;
        let verification = 'single-source-assertion; second-source verification pending';
        if (day === 1) {
          let position = 50, ends = 0, clicks = 0, work = 0;
          for (const line of input.trim().split(/\r?\n/)) {
            if (!/^[LR]\d+$/.test(line)) throw new Error('Invalid dial input');
            const distance = Number(line.slice(1));
            work += distance;
            if (work > 10000000) throw new Error('Independent reference safety bound exceeded');
            for (let i = 0; i < distance; i++) {
              position = (position + (line[0] === 'L' ? 99 : 1)) % 100;
              if (position === 0) clicks++;
            }
            if (position === 0) ends++;
          }
          if (String(part === 1 ? ends : clicks) !== expected) throw new Error('Independent click-by-click reference disagrees');
          verification = 'repository assertion + independently implemented click-by-click reference';
        }
        await writeFile(path.join(dir, `part${part}.txt`), statement, { mode: 0o600 });
        cases.push({ day, part, split: protocol.developmentDays.includes(day) ? 'development' : 'holdout', expected,
          inputSha256: hash(input), statementSha256: hash(statement), referenceSha256: hash(reference), sourceSha256: hash(markdown),
          inputUrl, referenceUrl, statementUrl: part === 1 ? officialUrl : statementUrl, verification, ready,
          statementReview: part === 1 ? 'official-public-part1' : day === 1 ? 'manually-reviewed-mirror; not authenticated against official Part 2' : 'blocked: mirror not reviewed; may be abridged or contain hints' });
      }
    } catch (e) { problems.push({ day, error: e.message }); }
  }
  const manifest = { version: '2025-v2', protocolSha256: hash(JSON.stringify(protocol)), cases, problems };
  const existing = await jsonRead(path.join(dataDir, 'manifest.json'), null);
  if (existing && JSON.stringify(existing) !== JSON.stringify(manifest)) throw new Error('Dataset changed: use a new version, never silently replace frozen data.');
  await jsonWrite(path.join(dataDir, 'manifest.json'), manifest);
  await jsonWrite(path.join(root, 'benchmarks/2025-data-index.json'), { ...manifest, cases: cases.map(({ expected, ...rest }) => rest) });
  output.info(`Dataset: ${cases.length}/23 paired parts, ready=${cases.filter(c => c.ready).length}, development=${cases.filter(c => c.split === 'development').length}, holdout=${cases.filter(c => c.split === 'holdout').length}, missing days=${problems.length}`);
  if (problems.length) throw new Error('Incomplete dataset: inspect local manifest. No inference started.');
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) prepareDataset().catch(e => { output.error(e.message); process.exitCode = 1; });
