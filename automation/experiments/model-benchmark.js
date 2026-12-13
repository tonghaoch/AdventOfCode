// Offline, strict one-shot multi-model benchmark against locally cached AoC data.
// Never makes AoC network requests, never passes expected answers or reference code to models,
// and stores all raw results under ignored .aoc/.
import { readFile, mkdir, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { createOutput, output } from '../output.js';
import { execute, safeEnv, jsonRead, jsonWrite, saveArtifacts, verify } from '../runtime.js';
import { isFinalDay, knownFinalDay } from '../finale.js';
import { detectFinalDay } from '../audit-year.js';

const progress = createOutput({ stdout: process.stderr });
const root = fileURLToPath(new URL('../../', import.meta.url));
const workerPath = fileURLToPath(new URL('./model-benchmark-worker.js', import.meta.url));

export const DEFAULT_MODELS = [
  'github-copilot/mai-code-2-flash@medium',
  'github-copilot/gpt-6-luna@medium',
  'github-copilot/mai-code-2@medium',
  'github-copilot/gpt-6.1-terra@medium',
  'github-copilot/grok-4.7@medium',
  'github-copilot/gpt-6.2-sol@medium',
  'github-copilot/gemini-4-neon@medium',
  'github-copilot/gpt-6.2-astra@medium',
];

// Curated 2025 screening subset covering 8 distinct problem families (10 parts):
// Day 1 (modular arithmetic + edge cases), Day 2 (number theory / inclusion-exclusion),
// Day 7 (grid DP / BigInt path counting), Day 9 (coordinate compression + 2D prefix sum),
// Day 10 (XOR BFS + parity-halving integer optimization), Day 12 (2D polyomino packing + search).
export const DEFAULT_2025_SCREEN_CASES = [
  { year: 2025, day: 1, part: 1 },
  { year: 2025, day: 1, part: 2 },
  { year: 2025, day: 2, part: 2 },
  { year: 2025, day: 7, part: 2 },
  { year: 2025, day: 9, part: 2 },
  { year: 2025, day: 10, part: 1 },
  { year: 2025, day: 10, part: 2 },
  { year: 2025, day: 12, part: 1 },
];

const sha = value => createHash('sha256').update(value).digest('hex');

export function parseModelSpec(spec, defaultThinking = 'medium') {
  const [modelPart, thinkingPart] = spec.split('@');
  const slash = modelPart.indexOf('/');
  const provider = slash >= 0 ? modelPart.slice(0, slash) : 'github-copilot';
  const model = slash >= 0 ? modelPart.slice(slash + 1) : modelPart;
  const thinking = thinkingPart || defaultThinking;
  if (!provider || !model || !thinking) throw new Error(`Invalid model spec: ${spec}`);
  return {
    provider,
    model,
    thinking,
    key: `${provider}__${model}__${thinking}`.replace(/[^a-zA-Z0-9._-]/g, '_'),
    label: `${model}@${thinking}`,
  };
}

export function parseCasesSpec(spec, year, { finalDay = null } = {}) {
  const resolvedFinalDay = finalDay ?? knownFinalDay(year);
  if (!spec || spec === 'screen') {
    if (year !== 2025) throw new Error('The "screen" preset is only defined for year 2025; pass --cases all or explicit day:part pairs.');
    return DEFAULT_2025_SCREEN_CASES;
  }
  if (spec === 'all') {
    const maxDay = resolvedFinalDay ?? 25;
    const cases = [];
    for (let day = 1; day <= maxDay; day++) {
      const parts = (resolvedFinalDay === day || isFinalDay(year, day)) ? [1] : [1, 2];
      for (const part of parts) cases.push({ year, day, part });
    }
    return cases;
  }
  return spec.split(',').map(token => token.trim()).filter(Boolean).map(token => {
    const match = token.match(/^(?:(\d{4}):)?(\d+)(?::([12]))?$/);
    if (!match) throw new Error(`Invalid case token: ${token} (use e.g. 1:1,10:2 or 10)`);
    const y = match[1] ? Number(match[1]) : year;
    const day = Number(match[2]);
    if (match[3]) return [{ year: y, day, part: Number(match[3]) }];
    const isFinale = (y === year && resolvedFinalDay === day) || isFinalDay(y, day);
    return (isFinale ? [1] : [1, 2]).map(part => ({ year: y, day, part }));
  }).flat();
}

async function detectAccountCache() {
  const aocDir = path.join(root, '.aoc');
  const entries = await readdir(aocDir, { withFileTypes: true });
  const candidates = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || !/^[0-9a-f]{16}$/i.test(entry.name)) continue;
    candidates.push(path.join(aocDir, entry.name));
  }
  if (candidates.length === 1) return candidates[0];
  throw new Error(`Could not auto-detect unique .aoc/<accountHash> directory (found ${candidates.length}); pass --cache explicitly.`);
}

async function loadCaseData(cacheDir, item) {
  const dayDir = path.join(cacheDir, String(item.year), String(item.day));
  const puzzle = await jsonRead(path.join(dayDir, 'puzzle.json'), null);
  if (!puzzle || !Array.isArray(puzzle.articles) || puzzle.articles.length < item.part) {
    throw new Error(`Missing cached puzzle articles for ${item.year} day ${item.day} part ${item.part}`);
  }
  const input = await readFile(path.join(dayDir, 'input.txt'), 'utf8');
  const dd = String(item.day).padStart(2, '0');
  const solutionPath = path.join(root, String(item.year), `Day${dd}`, 'solution.js');
  const mod = await import(pathToFileURL(solutionPath).href);
  const expected = String(await mod.solve(input, item.part));
  const cachedAnswer = puzzle.answers?.[item.part - 1];
  if (cachedAnswer !== undefined && String(cachedAnswer) !== expected) {
    throw new Error(`Reference mismatch on ${item.year} day ${item.day} part ${item.part}: solution.js vs puzzle.json`);
  }
  const statements = puzzle.articles.slice(0, item.part);
  return {
    ...item,
    id: `${item.year}-d${dd}-p${item.part}`,
    statements,
    input,
    expected,
    inputSha256: sha(input),
    statementSha256: sha(JSON.stringify(statements)),
  };
}

function summarizeUsage(usageList) {
  const list = Array.isArray(usageList) ? usageList : [];
  let input = 0, outputTokens = 0, cacheRead = 0, cacheWrite = 0, totalTokens = 0, costTotal = 0;
  for (const u of list) {
    input += u.input || 0;
    outputTokens += u.output || 0;
    cacheRead += u.cacheRead || 0;
    cacheWrite += u.cacheWrite || 0;
    totalTokens += u.totalTokens || 0;
    costTotal += u.cost?.total || 0;
  }
  return { input, output: outputTokens, cacheRead, cacheWrite, totalTokens, costTotal };
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function summarizeModel(spec, results) {
  const total = results.length;
  const correct = results.filter(r => r.status === 'correct').length;
  const wrongAnswer = results.filter(r => r.status === 'wrong_answer').length;
  const testOrRuntimeError = results.filter(r => r.status === 'verify_error').length;
  const modelError = results.filter(r => ['model_error', 'error', 'timeout'].includes(r.status)).length;
  const elapsedList = results.map(r => r.elapsedMs).filter(v => typeof v === 'number');
  const ttfbList = results.map(r => r.requestToFirstEventMs).filter(v => typeof v === 'number');
  const totalElapsedMs = elapsedList.reduce((a, b) => a + b, 0);
  const usage = results.reduce((acc, r) => {
    const u = r.usageSummary || {};
    acc.input += u.input || 0;
    acc.output += u.output || 0;
    acc.totalTokens += u.totalTokens || 0;
    acc.costTotal += u.costTotal || 0;
    return acc;
  }, { input: 0, output: 0, totalTokens: 0, costTotal: 0 });
  return {
    label: spec.label,
    provider: spec.provider,
    model: spec.model,
    thinking: spec.thinking,
    total,
    correct,
    accuracy: total ? correct / total : 0,
    wrongAnswer,
    testOrRuntimeError,
    modelError,
    totalElapsedMs,
    avgElapsedMs: elapsedList.length ? Math.round(totalElapsedMs / elapsedList.length) : null,
    medianElapsedMs: median(elapsedList) !== null ? Math.round(median(elapsedList)) : null,
    avgFirstEventMs: ttfbList.length ? Math.round(ttfbList.reduce((a, b) => a + b, 0) / ttfbList.length) : null,
    totalTokens: usage.totalTokens,
    outputTokens: usage.output,
    estimatedCostUsd: Number(usage.costTotal.toFixed(5)),
  };
}

async function runSingleCase({ outDir, spec, caseData, timeoutMs }) {
  const caseDir = path.join(outDir, spec.key, caseData.id);
  const resultFile = path.join(caseDir, 'result.json');
  const existing = await jsonRead(resultFile, null);
  if (existing && existing.status !== 'incomplete') {
    if (existing.statementSha256 !== caseData.statementSha256 || existing.inputSha256 !== caseData.inputSha256) {
      throw new Error(`Frozen case mismatch on resume for ${spec.label} ${caseData.id}; use a new --run-id.`);
    }
    return { ...existing, resumed: true };
  }

  const record = {
    runCaseId: caseData.id,
    year: caseData.year,
    day: caseData.day,
    part: caseData.part,
    provider: spec.provider,
    model: spec.model,
    thinking: spec.thinking,
    statementSha256: caseData.statementSha256,
    inputSha256: caseData.inputSha256,
    startedAt: new Date().toISOString(),
    status: 'incomplete',
  };
  await jsonWrite(resultFile, record);

  const task = {
    year: caseData.year,
    day: caseData.day,
    part: caseData.part,
    puzzle: caseData.statements,
  };
  await jsonWrite(path.join(caseDir, 'prompt-task.json'), task);

  const wallStart = Date.now();
  try {
    const raw = await execute(process.execPath, [workerPath], {
      input: JSON.stringify({ provider: spec.provider, model: spec.model, thinking: spec.thinking, task }),
      timeout: timeoutMs,
      env: safeEnv(true),
    });
    const response = JSON.parse(raw);
    await jsonWrite(path.join(caseDir, 'response.json'), response);
    record.turns = response.turns;
    record.effectiveThinking = response.effectiveThinking;
    record.workerElapsedMs = response.elapsedMs;
    record.requestToFirstEventMs = response.requestToFirstEventMs;
    record.usageSummary = summarizeUsage(response.usage);

    if (response.error) {
      record.status = 'model_error';
      record.error = response.error;
    } else if (!response.artifacts) {
      record.status = 'model_error';
      record.error = 'Worker returned no artifacts.';
    } else {
      const workDir = path.join(caseDir, 'work');
      await saveArtifacts(workDir, response.artifacts);
      try {
        const actual = await verify(workDir, caseData.input, caseData.part);
        record.matched = actual === caseData.expected;
        record.status = record.matched ? 'correct' : 'wrong_answer';
        if (!record.matched) record.error = 'Computed answer did not match expected answer.';
      } catch (verifyErr) {
        record.status = 'verify_error';
        record.error = verifyErr.message.slice(0, 600);
      }
    }
  } catch (err) {
    record.status = /timeout/i.test(err.message) ? 'timeout' : 'error';
    record.error = err.message.slice(0, 600);
  }
  record.elapsedMs = Date.now() - wallStart;
  record.finishedAt = new Date().toISOString();
  await jsonWrite(resultFile, record);
  return record;
}

async function runPool(items, concurrency, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (true) {
      const idx = next++;
      if (idx >= items.length) return;
      results[idx] = await fn(items[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results;
}

function formatTable(summaries) {
  const headers = ['Model', 'Pass', 'Acc', 'Wrong', 'VerifyErr', 'ModErr', 'Avg(s)', 'Med(s)', 'TTFB(s)', 'Total(s)', 'OutTok', 'Est($)'];
  const rows = summaries.map(s => [
    s.label,
    `${s.correct}/${s.total}`,
    `${(s.accuracy * 100).toFixed(0)}%`,
    String(s.wrongAnswer),
    String(s.testOrRuntimeError),
    String(s.modelError),
    s.avgElapsedMs !== null ? (s.avgElapsedMs / 1000).toFixed(1) : '-',
    s.medianElapsedMs !== null ? (s.medianElapsedMs / 1000).toFixed(1) : '-',
    s.avgFirstEventMs !== null ? (s.avgFirstEventMs / 1000).toFixed(1) : '-',
    (s.totalElapsedMs / 1000).toFixed(1),
    String(s.outputTokens),
    s.estimatedCostUsd.toFixed(4),
  ]);
  const widths = headers.map((h, i) => Math.max(h.length, ...rows.map(r => r[i].length)));
  const fmt = row => row.map((cell, i) => i === 0 ? cell.padEnd(widths[i]) : cell.padStart(widths[i])).join('  ');
  return [fmt(headers), widths.map(w => '-'.repeat(w)).join('  '), ...rows.map(fmt)].join('\n');
}

async function main() {
  const { values } = parseArgs({
    options: {
      'run-id': { type: 'string', default: '2025-screen-medium-v1' },
      year: { type: 'string', default: '2025' },
      cases: { type: 'string', default: 'screen' },
      models: { type: 'string' },
      thinking: { type: 'string', default: 'medium' },
      cache: { type: 'string' },
      timeout: { type: 'string', default: '240000' },
      concurrency: { type: 'string', default: '4' },
    },
  });

  const year = Number(values.year);
  const timeoutMs = Number(values.timeout);
  const concurrency = Math.max(1, Number(values.concurrency));
  const runId = values['run-id'];
  const cacheDir = values.cache ? path.resolve(values.cache) : await detectAccountCache();
  const modelSpecs = (values.models ? values.models.split(',').map(s => s.trim()).filter(Boolean) : DEFAULT_MODELS)
    .map(spec => parseModelSpec(spec, values.thinking));
  const detectedFinalDay = await detectFinalDay({ cache: cacheDir, year });
  const rawCases = parseCasesSpec(values.cases, year, { finalDay: detectedFinalDay });

  progress.title(`AoC / Offline Model Benchmark / ${runId}`);
  progress.field('Cases', `${rawCases.length} (${rawCases.map(c => `${c.year}d${c.day}p${c.part}`).join(', ')})`);
  progress.field('Models', modelSpecs.map(m => m.label).join(', '));
  progress.field('Mode', `strict one-shot (no retries, tools=[]), timeout=${timeoutMs / 1000}s, concurrency=${concurrency}`);

  const loadedCases = [];
  for (const c of rawCases) loadedCases.push(await loadCaseData(cacheDir, c));
  progress.success(`Loaded and cross-checked ${loadedCases.length} cases from local cache + published solution.js.`);

  const outDir = path.join(root, '.aoc', 'benchmarks', runId);
  await mkdir(outDir, { recursive: true });

  const jobs = [];
  for (const spec of modelSpecs) {
    for (const caseData of loadedCases) jobs.push({ spec, caseData });
  }

  let completed = 0;
  const allResults = await runPool(jobs, concurrency, async ({ spec, caseData }) => {
    const res = await runSingleCase({ outDir, spec, caseData, timeoutMs });
    completed++;
    const tag = res.resumed ? 'RESUME' : res.status.toUpperCase();
    const sec = typeof res.elapsedMs === 'number' ? `${(res.elapsedMs / 1000).toFixed(1)}s` : '-';
    const detail = res.error ? ` | ${res.error.slice(0, 120)}` : '';
    progress[res.status === 'correct' ? 'success' : 'warn'](
      `[${completed}/${jobs.length}] ${spec.label.padEnd(24)} ${caseData.id} -> ${tag} (${sec})${detail}`
    );
    return res;
  });

  const summaries = modelSpecs.map(spec => {
    const group = allResults.filter(r => r.provider === spec.provider && r.model === spec.model && r.thinking === spec.thinking);
    return summarizeModel(spec, group);
  });

  const matrix = {};
  for (const spec of modelSpecs) {
    matrix[spec.label] = {};
    for (const c of loadedCases) {
      const r = allResults.find(x => x.provider === spec.provider && x.model === spec.model && x.thinking === spec.thinking && x.runCaseId === c.id);
      matrix[spec.label][c.id] = {
        status: r?.status,
        elapsedMs: r?.elapsedMs,
        requestToFirstEventMs: r?.requestToFirstEventMs,
        outputTokens: r?.usageSummary?.output,
        estimatedCostUsd: r?.usageSummary?.costTotal,
        error: r?.error,
      };
    }
  }

  const report = {
    runId,
    createdAt: new Date().toISOString(),
    mode: 'strict-one-shot; tools=[]; no retries; offline local verification',
    timeoutMs,
    concurrency,
    cases: loadedCases.map(c => ({ id: c.id, year: c.year, day: c.day, part: c.part, inputSha256: c.inputSha256, statementSha256: c.statementSha256 })),
    summaries,
    matrix,
  };
  await jsonWrite(path.join(outDir, 'report.json'), report);

  progress.section('Summary Table');
  process.stderr.write('\n' + formatTable(summaries) + '\n\n');
  output.json({ runId, outDir, summaries, matrix });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    output.error(error.message);
    process.exitCode = 1;
  });
}
