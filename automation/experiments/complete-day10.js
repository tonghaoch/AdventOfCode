import { readFile, writeFile, mkdir, cp, rename, rm, mkdtemp } from 'node:fs/promises';
import path from 'node:path';
import { output } from '../output.js';
import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';
import { root, dataDir, hash } from './dataset-2025.js';
import { jsonRead, jsonWrite } from '../runtime.js';

export const sourceUrl = 'https://forge.winters.house/ada/aoc-2025/raw/commit/b9ce8890cb0f786e921747cc4bd4791ec04daef3/10/README.md';
export const sourceHash = '9ea3e07f30bc6b620739b3417d787d3402b5a13ded57cbbc62436ae2d0310a20';
export function normalizeStatement(text) {
  return text.replace(/^```.*$/gm, '').toLowerCase().replace(/[^a-z0-9]/g, '');
}
export function extractPartTwo(markdown, officialPartOne) {
  const marker = '--- Part Two ---';
  const segments = markdown.split(marker);
  if (segments.length !== 2) throw new Error('Expected exactly one Part Two boundary');
  if (normalizeStatement(segments[0]) !== normalizeStatement(load(officialPartOne)('article').text())) throw new Error('Mirror Part 1 differs from official text');
  const statement = segments[1].trim();
  const end = 'What is the fewest button presses required to correctly configure the joltage level counters on all of the machines?';
  if (!statement.startsWith('All of the machines are starting to come online!') || !statement.endsWith(end)) throw new Error('Missing statement boundary or unexpected trailing material');
  const required = ['(Ignore the indicator light diagrams.)', 'The counters are all initially set to zero.', 'each listed counter is increased by 1', 'as many times as you like', 'minimum of 10 button presses', 'minimum of 12 button presses', 'minimum of 11 button presses', '10 + 12 + 11 = 33'];
  for (const text of required) if (!statement.includes(text)) throw new Error(`Missing reviewed statement element: ${text}`);
  if (/^#{1,6}\s|Your puzzle answer was|```(?:python|rust|javascript|js)\b/m.test(statement)) throw new Error('Unexpected solution material');
  return statement;
}
async function validateFrozenFiles(dir, manifest) {
  for (const item of manifest.cases) {
    const base = path.join(dir, String(item.day));
    if (hash(await readFile(path.join(base, 'input.txt'), 'utf8')) !== item.inputSha256 || hash(await readFile(path.join(base, `part${item.part}.txt`), 'utf8')) !== item.statementSha256) throw new Error('Frozen dataset file mismatch');
  }
}
async function main() {
  const protocol = await jsonRead(path.join(root, 'benchmarks/2025-day10-part2-protocol.json'));
  if (protocol.datasetVersion !== '2025-v3') throw new Error('Unexpected destination version');
  const target = path.join(root, '.aoc/datasets', protocol.datasetVersion);
  const old = await jsonRead(path.join(dataDir, 'manifest.json'));
  await validateFrozenFiles(dataDir, old);
  const cachedSource = path.join(root, '.aoc/staging/day10/source.md');
  let source;
  try { source = await readFile(cachedSource, 'utf8'); }
  catch (e) {
    if (e.code !== 'ENOENT') throw e;
    const r = await fetch(sourceUrl, { redirect: 'error', signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error(`Source HTTP ${r.status}`);
    source = await r.text();
    await mkdir(path.dirname(cachedSource), { recursive: true });
    await writeFile(cachedSource, source, { mode: 0o600 });
  }
  if (hash(source) !== sourceHash) throw new Error('Pinned source SHA-256 mismatch');
  const statement = extractPartTwo(source, await readFile(path.join(dataDir, '10/part1.txt'), 'utf8'));
  const cases = old.cases.map(item => item.day === 10 && item.part === 2 ? {
    ...item, ready: true, statementSha256: hash(statement), sourceSha256: hash(source), statementUrl: sourceUrl,
    statementReview: 'complete pinned mirror manually reviewed; companion Part 1 normalized text matches official; Part 2 not authenticated against official page',
  } : item);
  const manifest = { ...old, version: protocol.datasetVersion, protocolSha256: hash(JSON.stringify(protocol)), parentVersion: old.version, parentManifestSha256: hash(JSON.stringify(old)), cases };
  const existing = await jsonRead(path.join(target, 'manifest.json'), null);
  if (existing) {
    if (JSON.stringify(existing) !== JSON.stringify(manifest)) throw new Error('Destination already frozen with different metadata');
    await validateFrozenFiles(target, existing);
  } else {
    const staging = await mkdtemp(path.join(root, '.aoc/datasets/.day10-build-'));
    try {
      await cp(dataDir, staging, { recursive: true });
      await writeFile(path.join(staging, '10/part2.txt'), statement, { mode: 0o600 });
      await writeFile(path.join(staging, '10/part2-source.md'), source, { mode: 0o600 });
      await jsonWrite(path.join(staging, 'manifest.json'), manifest);
      await validateFrozenFiles(staging, manifest);
      await rename(staging, target);
    } finally { await rm(staging, { recursive: true, force: true }); }
  }
  await jsonWrite(path.join(root, 'benchmarks/2025-v3-data-index.json'), { ...manifest, cases: cases.map(({ expected, ...rest }) => rest) });
  output.success('2025-v3 frozen: Day 10 Part 2 approved; 14/23 parts ready. Old dataset/results unchanged.');
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(e => { output.error(e.message); process.exitCode = 1; });
