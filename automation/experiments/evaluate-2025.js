import { readFile, mkdir, open, unlink } from 'node:fs/promises';
import path from 'node:path';
import { createOutput, output } from '../output.js';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { root, dataDir as defaultDataDir, protocolPath, hash } from './dataset-2025.js';
import { execute, safeEnv, jsonRead, jsonWrite, saveArtifacts, verify } from '../runtime.js';

const progress = createOutput({ stdout: process.stderr });

export function makeTask(item, statements, arm) {
  if (item.split !== 'development') throw new Error('Holdout evaluation is disabled during development');
  if (!item.ready) throw new Error('Statement not approved for evaluation');
  return { day: item.day, part: item.part, arm, puzzle: statements };
}
export function summarizeArm(results) {
  const scored = results.filter(r => !['blocked_data', 'budget_skipped'].includes(r.status));
  return { scheduled: results.length, attempted: scored.length, correct: scored.filter(r => r.status === 'correct').length,
    blocked: results.filter(r => r.status === 'blocked_data').length, budgetSkipped: results.filter(r => r.status === 'budget_skipped').length,
    statusCounts: Object.fromEntries([...new Set(results.map(r => r.status))].map(s => [s, results.filter(r => r.status === s).length])) };
}
export function selectParts(protocol, day) {
  const parts = protocol.pilotParts ?? (day === 12 ? [1] : [1, 2]);
  if (!Array.isArray(parts) || !parts.length || new Set(parts).size !== parts.length || parts.some(p => ![1, 2].includes(p) || (day === 12 && p === 2))) throw new Error('Invalid pilot parts');
  return parts;
}
async function main() {
  progress.title('AoC / Offline evaluation / 2025');
  const { values } = parseArgs({ options: { protocol: { type: 'string' } } });
  const protocol = await jsonRead(values.protocol ? path.resolve(values.protocol) : protocolPath);
  if (protocol.datasetVersion && !/^2025-v[1-9]\d*$/.test(protocol.datasetVersion)) throw new Error('Invalid dataset version');
  const dataDir = protocol.datasetVersion ? path.join(root, '.aoc/datasets', protocol.datasetVersion) : defaultDataDir;
  const manifest = await jsonRead(path.join(dataDir, 'manifest.json'));
  if (manifest.protocolSha256 !== hash(JSON.stringify(protocol))) throw new Error('Protocol differs from frozen dataset');
  if (protocol.maxSelfTestsPerSession !== 3 || protocol.arms.join(',') !== 'single,selftest') throw new Error('Unsupported worker budget/config');
  const worker = fileURLToPath(new URL('./evaluation-worker.js', import.meta.url));
  const fingerprint = hash(JSON.stringify({ protocol, manifest }) + (await Promise.all([
    'experiments/evaluation-worker.js', 'experiments/selftest-tool.js', 'runtime.js', 'settings.js', 'experiments/evaluate-2025.js',
  ].map(f => readFile(path.join(root, 'automation', f), 'utf8')))).join('\n') + await readFile(path.join(root, 'package-lock.json'), 'utf8'));
  const dir = path.join(root, '.aoc/evaluations', protocol.id);
  await mkdir(dir, { recursive: true });
  const lock = await open(path.join(dir, 'run.lock'), 'wx');
  try {
    const ledgerFile = path.join(dir, 'ledger.json');
    const ledger = await jsonRead(ledgerFile, { fingerprint, startedAt: Date.now(), sessions: 0, reservedTurns: 0 });
    if (ledger.fingerprint !== fingerprint) throw new Error('Experiment code/data changed; create a new protocol ID rather than mixing results');
    await jsonWrite(ledgerFile, ledger);
    const results = [];
    for (const day of protocol.pilotDays) {
      if (!protocol.developmentDays.includes(day)) throw new Error('Pilot contains a holdout day');
      for (const part of selectParts(protocol, day)) {
        const item = manifest.cases.find(c => c.day === day && c.part === part);
        for (const arm of protocol.arms) {
          const caseDir = path.join(dir, `${day}-${part}-${arm}`), resultFile = path.join(caseDir, 'result.json');
          const previous = await jsonRead(resultFile, null);
          if (previous) {
            progress.info(`Resume: day ${day} part ${part}, ${arm}, already recorded (${previous.status}).`);
            results.push(previous); continue;
          }
          const result = { day, part, arm, status: 'incomplete' };
          if (!item?.ready) {
            result.status = 'blocked_data'; result.reason = item?.statementReview || 'missing paired data';
          } else {
            const reserve = arm === 'single' ? 1 : 4;
            const remainingMs = ledger.startedAt + protocol.totalTimeoutMs - Date.now();
            if (ledger.sessions >= protocol.maxSessions || ledger.reservedTurns + reserve > protocol.maxModelTurns || remainingMs < 70000) result.status = 'budget_skipped';
            else {
              // Reserve before spawning: an interrupted session consumes its full reservation.
              ledger.sessions++; ledger.reservedTurns += reserve;
              await jsonWrite(ledgerFile, ledger);
              await jsonWrite(resultFile, result);
              const started = Date.now();
              progress.run(`2025 day ${day} part ${part}, ${arm}`);
              try {
                const statements = [];
                for (let p = 1; p <= part; p++) {
                  const text = await readFile(path.join(dataDir, String(day), `part${p}.txt`), 'utf8');
                  if (hash(text) !== manifest.cases.find(c => c.day === day && c.part === p)?.statementSha256) throw new Error('Statement hash mismatch');
                  statements.push(text);
                }
                const task = makeTask(item, statements, arm);
                await jsonWrite(path.join(caseDir, 'prompt-task.json'), task);
                const response = JSON.parse(await execute(process.execPath, [worker], { input: JSON.stringify(task),
                  timeout: Math.min(protocol.sessionTimeoutMs, remainingMs - 65000), env: safeEnv(true) }));
                await jsonWrite(path.join(caseDir, 'response.json'), response);
                result.turns = response.turns; result.selfTests = response.selfTests; result.usage = response.usage;
                if (response.model !== protocol.model || response.provider !== protocol.provider || response.thinking !== protocol.thinking) throw new Error('Effective model configuration mismatch');
                if (response.error) { result.status = 'model_error'; result.error = response.error; }
                else {
                  const input = await readFile(path.join(dataDir, String(day), 'input.txt'), 'utf8');
                  if (hash(input) !== item.inputSha256) throw new Error('Input hash mismatch');
                  const work = path.join(caseDir, 'work');
                  await saveArtifacts(work, response.artifacts);
                  result.actual = await verify(work, input, part);
                  result.status = result.actual === item.expected ? 'correct' : 'wrong_answer';
                }
              } catch (e) { result.status = 'error'; result.error = e.message; }
              result.elapsedMs = Date.now() - started;
              progress[result.status === 'correct' ? 'success' : 'warn'](`${result.status}, ${(result.elapsedMs / 1000).toFixed(1)}s, model turns=${result.turns ?? 'unknown'}`);
            }
          }
          if (['blocked_data', 'budget_skipped'].includes(result.status)) progress.warn(`Day ${day} part ${part}, ${arm}: ${result.status}.`);
          await jsonWrite(resultFile, result);
          results.push(result);
        }
      }
    }
    const summary = Object.fromEntries(protocol.arms.map(arm => [arm, summarizeArm(results.filter(r => r.arm === arm))]));
    await jsonWrite(path.join(dir, 'report.json'), { protocol, fingerprint, summary, results });
    progress.section('Evaluation summary (JSON on stdout)');
    output.json(summary);
  } finally { await lock.close(); await unlink(path.join(dir, 'run.lock')); }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(e => { output.error(e.message); process.exitCode = 1; });
