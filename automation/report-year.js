import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { jsonRead } from './runtime.js';
import { detectFinalDay } from './audit-year.js';
import { output } from './output.js';

function median(values) {
  const numbers = values.filter(v => typeof v === 'number' && Number.isFinite(v)).sort((a, b) => a - b);
  if (!numbers.length) return null;
  const mid = Math.floor(numbers.length / 2);
  return numbers.length % 2 ? numbers[mid] : Math.round((numbers[mid - 1] + numbers[mid]) / 2);
}

function summarizeUsage(list) {
  let input = 0, outputTokens = 0, cacheRead = 0, cacheWrite = 0, totalTokens = 0, costUsd = 0;
  for (const item of Array.isArray(list) ? list : []) {
    if (!item || typeof item !== 'object') continue;
    input += item.input || 0;
    outputTokens += item.output || 0;
    cacheRead += item.cacheRead || 0;
    cacheWrite += item.cacheWrite || 0;
    totalTokens += item.totalTokens || 0;
    costUsd += item.cost?.total || 0;
  }
  return { input, output: outputTokens, cacheRead, cacheWrite, totalTokens, costUsd: Number(costUsd.toFixed(6)) };
}

async function loadTimingsByDay(accountCache, year) {
  const dir = path.join(accountCache, 'timings');
  let entries;
  try { entries = await readdir(dir); }
  catch (error) { if (error.code === 'ENOENT') return new Map(); throw error; }

  const pattern = new RegExp(`^${year}-(\\d+)-(\\d+)-\\d+\\.json$`);
  const grouped = new Map();
  for (const name of entries) {
    const match = name.match(pattern);
    if (!match) continue;
    const day = Number(match[1]);
    const timestamp = Number(match[2]);
    if (!grouped.has(day)) grouped.set(day, []);
    grouped.get(day).push({ name, timestamp });
  }

  const byDay = new Map();
  for (const [day, items] of grouped) {
    items.sort((a, b) => b.timestamp - a.timestamp);
    let chosen = null;
    for (const item of items) {
      const record = await jsonRead(path.join(dir, item.name), null);
      if (!record || !Array.isArray(record.events)) continue;
      if (!chosen) chosen = record;
      if (record.events.some(e => e.stage === 'run_finished' && e.status === 'complete')) {
        chosen = record;
        break;
      }
    }
    if (!chosen) continue;
    const events = chosen.events;
    const puzzleReceived = events.find(e => e.stage === 'puzzle_received' && typeof e.releaseOffsetMs === 'number');
    const modelStart = events.find(e => e.stage === 'model_request_started');
    const firstStream = modelStart
      ? events.find(e => e.stage === 'first_stream_event' && e.at >= modelStart.at && (!modelStart.requestId || e.requestId === modelStart.requestId))
      : null;
    const finished = [...events].reverse().find(e => e.stage === 'run_finished');
    byDay.set(day, {
      releasePuzzleMs: puzzleReceived?.releaseOffsetMs ?? null,
      ttfbMs: modelStart && firstStream ? firstStream.at - modelStart.at : null,
      totalRunMs: finished?.elapsedMs ?? null,
      runStatus: finished?.status ?? null,
    });
  }
  return byDay;
}

export async function buildYearReport({ cache, year }) {
  if (!Number.isInteger(year) || year < 2015) throw new Error('Invalid year.');
  const accountCache = path.basename(cache) === 'rebuild-v1' ? path.dirname(cache) : cache;
  const finalDay = await detectFinalDay({ cache, year });
  const timingsByDay = await loadTimingsByDay(accountCache, year);

  let maxDay = finalDay ?? 0;
  if (!maxDay) {
    for (let day = 25; day >= 1; day--) {
      const state = await jsonRead(path.join(cache, String(year), String(day), 'state.json'), null);
      const puzzle = await jsonRead(path.join(cache, String(year), String(day), 'puzzle.json'), null);
      if (state || puzzle || timingsByDay.has(day)) { maxDay = day; break; }
    }
  }
  if (!maxDay) throw new Error(`No cached runs found for year ${year}.`);

  const days = [];
  for (let day = 1; day <= maxDay; day++) {
    const dir = path.join(cache, String(year), String(day));
    const state = await jsonRead(path.join(dir, 'state.json'), null);
    const puzzle = await jsonRead(path.join(dir, 'puzzle.json'), null);
    const isFinal = finalDay === day;
    const p1 = state?.parts?.['1'];
    const p2 = state?.parts?.['2'];
    const usage = summarizeUsage([
      ...(state?.artifacts?._meta?.usage ?? []),
      ...(state?.artifacts?._finalizeMeta?.usage ?? []),
    ]);
    const timing = timingsByDay.get(day) ?? { releasePuzzleMs: null, ttfbMs: null, totalRunMs: null, runStatus: null };
    days.push({
      day,
      published: !!state?.published,
      complete: !!puzzle?.complete,
      finalStar: isFinal ? (state?.finalStar?.status ?? 'unknown') : null,
      part1Attempts: p1?.attempts ?? 0,
      part1Wrong: p1?.wrong?.length ?? 0,
      part2Attempts: isFinal ? 0 : (p2?.attempts ?? 0),
      part2Wrong: isFinal ? 0 : (p2?.wrong?.length ?? 0),
      solveMs: state?.artifacts?._meta?.elapsedMs ?? null,
      finalizeMs: state?.artifacts?._finalizeMeta?.elapsedMs ?? null,
      reusedSession: state?.artifacts?._meta?.reusedSession ?? null,
      releasePuzzleMs: timing.releasePuzzleMs,
      ttfbMs: timing.ttfbMs,
      totalRunMs: timing.totalRunMs,
      tokens: usage,
    });
  }

  const summary = {
    days: maxDay,
    finalDayKnown: finalDay !== null,
    completedDays: days.filter(d => d.complete).length,
    publishedDays: days.filter(d => d.published).length,
    totalAttempts: days.reduce((n, d) => n + d.part1Attempts + d.part2Attempts, 0),
    totalWrongAnswers: days.reduce((n, d) => n + d.part1Wrong + d.part2Wrong, 0),
    totalTokens: days.reduce((n, d) => n + d.tokens.totalTokens, 0),
    totalCacheRead: days.reduce((n, d) => n + d.tokens.cacheRead, 0),
    totalCacheWrite: days.reduce((n, d) => n + d.tokens.cacheWrite, 0),
    totalCostUsd: Number(days.reduce((n, d) => n + d.tokens.costUsd, 0).toFixed(6)),
    medianSolveMs: median(days.map(d => d.solveMs)),
    medianFinalizeMs: median(days.map(d => d.finalizeMs)),
    medianTtfbMs: median(days.map(d => d.ttfbMs)),
    medianReleasePuzzleMs: median(days.map(d => d.releasePuzzleMs)),
  };
  return {
    year,
    evidence: 'Read-only summary of local cached state and timing logs; no answers or credentials included.',
    summary,
    days,
  };
}

function formatMs(value) {
  if (typeof value !== 'number') return '-';
  return value >= 1000 ? `${(value / 1000).toFixed(1)}s` : `${value}ms`;
}

export function renderYearReport(report, ui = output) {
  ui.title(`AoC / Year Report / ${report.year}`);
  ui.field('Completed days', `${report.summary.completedDays}/${report.summary.days} (published: ${report.summary.publishedDays})`, 22);
  ui.field('Attempts / Wrong', `${report.summary.totalAttempts} attempts, ${report.summary.totalWrongAnswers} wrong`, 22);
  ui.field('Median solve / fin', `${formatMs(report.summary.medianSolveMs)} / ${formatMs(report.summary.medianFinalizeMs)}`, 22);
  ui.field('Median TTFB / T+GET', `${formatMs(report.summary.medianTtfbMs)} / ${formatMs(report.summary.medianReleasePuzzleMs)}`, 22);
  ui.field('Tokens (cache)', `${report.summary.totalTokens} total (cacheRead: ${report.summary.totalCacheRead}, cacheWrite: ${report.summary.totalCacheWrite})`, 22);
  if (report.summary.totalCostUsd > 0) ui.field('Estimated cost', `$${report.summary.totalCostUsd.toFixed(4)}`, 22);
  ui.section('Per-day breakdown');
  for (const d of report.days) {
    const p1 = `P1 ${d.part1Attempts}/${d.part1Wrong}`;
    const p2 = d.finalStar !== null ? 'P2 final' : `P2 ${d.part2Attempts}/${d.part2Wrong}`;
    const status = d.finalStar !== null ? `star:${d.finalStar}` : (d.complete ? 'complete' : 'pending');
    const summary = [
      p1,
      p2,
      `solve ${formatMs(d.solveMs)}`,
      ...(d.finalizeMs !== null ? [`fin ${formatMs(d.finalizeMs)}`] : []),
      ...(d.ttfbMs !== null ? [`TTFB ${formatMs(d.ttfbMs)}`] : []),
      `tokens ${d.tokens.totalTokens} (cacheRd ${d.tokens.cacheRead})`,
      status,
    ].join(' | ');
    ui.field(`Day ${String(d.day).padStart(2, '0')}`, summary, 8);
  }
}

async function main() {
  const { values } = parseArgs({ options: { cache: { type: 'string' }, year: { type: 'string' }, json: { type: 'boolean' } } });
  if (!values.cache) throw new Error('Specify --cache with the local account-cache path, not a session cookie.');
  const report = await buildYearReport({ cache: path.resolve(values.cache), year: Number(values.year) });
  if (values.json) output.json(report);
  else renderYearReport(report);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { output.error(error.message); process.exitCode = 1; });
}
