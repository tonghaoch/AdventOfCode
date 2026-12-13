// Offline, no-cookie benchmark. Reference answers NEVER enter generate().
import { readFile, writeFile, mkdir, open, unlink } from 'node:fs/promises';
import path from 'node:path';
import { createOutput, output } from '../output.js';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { load } from 'cheerio';
import { generate, saveArtifacts, verify, jsonRead, jsonWrite } from '../runtime.js';
import { DEFAULT_MODEL, DEFAULT_PROVIDER, DEFAULT_THINKING } from '../settings.js';

const progress = createOutput({ stdout: process.stderr });
const root = fileURLToPath(new URL('../../', import.meta.url));
const base = path.join(root, '.aoc', 'benchmark', '2023-part1-pilot-v1');
const revision = 'b5d0e7174867376590824db91057aac21f11f8f4';
const repo = 'fornwall/advent-of-code';
const days = [1, 5, 12, 17, 23, 24]; // Frozen before any inference; not a random sample.
const sha = value => createHash('sha256').update(value).digest('hex');
async function cached(url, file) {
  try { return await readFile(file, 'utf8'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const r = await fetch(url, { signal: AbortSignal.timeout(30000), redirect: 'error',
    headers: { 'User-Agent': 'github.com/MichaelCTH/AdventOfCode offline-evaluation' } });
  if (!r.ok) throw new Error(`Download failed: ${r.status} ${url}`);
  const text = await r.text();
  await writeFile(file, text, { mode: 0o600 });
  return text;
}
export function summarize(results) {
  const correct = results.filter(r => r.status === 'correct').length;
  const n = results.length;
  if (!n) return { n: 0, correct: 0 };
  const p = correct / n, z = 1.96, den = 1 + z*z/n;
  const center = (p + z*z/(2*n))/den;
  const half = z * Math.sqrt(p*(1-p)/n + z*z/(4*n*n))/den;
  return { n, correct, accuracy: p, descriptiveWilson95: [center-half, center+half] };
}
async function main() {
  progress.title('AoC / Offline benchmark / 2023 Part 1');
  progress.field('Model', `${DEFAULT_PROVIDER}/${DEFAULT_MODEL} / ${DEFAULT_THINKING}`);
  await mkdir(base, { recursive: true });
  const lockPath = path.join(base, 'run.lock');
  const lock = await open(lockPath, 'wx');
  try {
    const manifest = [];
    for (const day of days) {
      const dir = path.join(base, String(day));
      await mkdir(dir, { recursive: true });
      const prefix = `https://raw.githubusercontent.com/${repo}/${revision}/crates/core/src/year2023/day${String(day).padStart(2, '0')}`;
      const input = await cached(`${prefix}_input.txt`, path.join(dir, 'input.txt'));
      const reference = await cached(`${prefix}.rs`, path.join(dir, 'reference.rs'));
      const match = reference.match(/test_part_one(?:_no_allocations)?!\(real_input\s*=>\s*([\d_]+)\)/);
      if (!match) throw new Error(`Cannot unambiguously extract expected answer for day ${day}`);
      const url = `https://adventofcode.com/2023/day/${day}`;
      const html = await cached(url, path.join(dir, 'puzzle.html'));
      const $ = load(html), puzzle = $('article.day-desc').first().toString();
      if (!puzzle) throw new Error(`No puzzle article for day ${day}`);
      manifest.push({ year: 2023, day, part: 1, inputSha256: sha(input), puzzleSha256: sha(puzzle), referenceSha256: sha(reference), expected: match[1].replaceAll('_', ''), inputUrl: `${prefix}_input.txt`, referenceUrl: `${prefix}.rs`, puzzleUrl: url });
      // AoC courtesy delay, only six page downloads; never request personal input or POST.
      await new Promise(resolve => setTimeout(resolve, 3000));
    }
    await jsonWrite(path.join(base, 'manifest.json'), { repo, revision, cases: manifest });
    for (const item of manifest) {
      const dir = path.join(base, String(item.day)), resultFile = path.join(dir, 'result.json');
      const previous = await jsonRead(resultFile, null);
      if (previous) {
        if (previous.inputSha256 !== item.inputSha256 || previous.puzzleSha256 !== item.puzzleSha256 || previous.referenceSha256 !== item.referenceSha256 || previous.provider !== DEFAULT_PROVIDER || previous.model !== DEFAULT_MODEL || previous.thinking !== DEFAULT_THINKING) throw new Error('Resume configuration mismatch; choose a fresh benchmark directory.');
        progress.info(`Resume: day ${item.day} already recorded (${previous.status})`);
        continue;
      }
      const result = { ...item, provider: DEFAULT_PROVIDER, model: DEFAULT_MODEL, thinking: DEFAULT_THINKING, startedAt: new Date().toISOString(), status: 'incomplete' };
      // A killed run is not silently retried; preserve the pre-registered attempt.
      await jsonWrite(resultFile, result);
      const started = Date.now();
      progress.run(`Running 2023 day ${item.day} part 1: ${DEFAULT_MODEL} / ${DEFAULT_THINKING}`);
      try {
        const html = await readFile(path.join(dir, 'puzzle.html'), 'utf8');
        const $ = load(html);
        const task = { year: 2023, day: item.day, part: 1, puzzle: [$('article.day-desc').first().toString()] };
        await jsonWrite(path.join(dir, 'prompt-task.json'), task);
        const artifacts = await generate(task, 600000);
        result.metadata = artifacts._meta;
        if (artifacts._meta?.model !== DEFAULT_MODEL || artifacts._meta?.thinking !== DEFAULT_THINKING) throw new Error('Effective model/effort mismatch');
        await jsonWrite(path.join(dir, 'artifacts.json'), artifacts);
        const work = path.join(dir, 'work');
        await saveArtifacts(work, artifacts);
        result.actual = await verify(work, await readFile(path.join(dir, 'input.txt'), 'utf8'), 1);
        result.status = result.actual === item.expected ? 'correct' : 'wrong_answer';
      } catch (e) { result.status = 'error'; result.error = e.message; }
      result.elapsedMs = Date.now() - started;
      await jsonWrite(resultFile, result);
      progress[result.status === 'correct' ? 'success' : 'warn'](`Day ${item.day}: ${result.status}, ${(result.elapsedMs/1000).toFixed(1)}s`);
    }
    const results = await Promise.all(days.map(day => jsonRead(path.join(base, String(day), 'result.json'))));
    const report = { protocol: '2023-part1-pilot-v1', mode: 'Pi SDK tools=[]; no knowledge; one generation per part; no repair; host tests and hidden-input grading', repo, revision, provider: DEFAULT_PROVIDER, model: DEFAULT_MODEL, thinking: DEFAULT_THINKING, summary: summarize(results), results };
    await jsonWrite(path.join(base, 'report.json'), report);
    progress.section('Benchmark summary (JSON on stdout)');
    output.json(report.summary);
  } finally { await lock.close(); await unlink(lockPath); }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(e => { output.error(e.message); process.exitCode = 1; });
