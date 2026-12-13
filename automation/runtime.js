import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdir, rename, lstat, open, unlink } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const files = ['solution.js', 'solution.test.js', 'README.md'];
export const worker = fileURLToPath(new URL('./pi-worker.js', import.meta.url));
export const REBUILD_CACHE_DIR = 'rebuild-v1';
export const isRebuildCache = cache => path.basename(cache) === REBUILD_CACHE_DIR;
export const accountCacheDir = cache => (isRebuildCache(cache) ? path.dirname(cache) : cache);
export const rebuildCacheDir = cache => path.join(accountCacheDir(cache), REBUILD_CACHE_DIR);
export const dayCacheDir = (cache, year, day) => path.join(cache, String(year), String(day));
export function safeEnv(forPi = false) {
  if (forPi) return Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^AOC_|^NODE_OPTIONS$|^NODE_PATH$/i.test(key)));
  return Object.fromEntries(Object.entries(process.env).filter(([key]) => /^(PATH|SystemRoot|WINDIR|TEMP|TMP|PATHEXT)$/i.test(key)));
}
export function execute(command, args, { cwd, input = '', timeout = 30000, timeoutMessage = 'Process timeout.', env = safeEnv(), maxBuffer = 2_000_000 } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, env, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    let out = '', err = '', failure;
    const timer = setTimeout(() => { failure = new Error(timeoutMessage); child.kill(); }, timeout);
    child.on('error', e => { clearTimeout(timer); reject(e); });
    for (const [stream, isError] of [[child.stdout, false], [child.stderr, true]]) stream.on('data', data => {
      if (isError) err += data; else out += data;
      if (out.length + err.length > maxBuffer) { failure = new Error('Process output limit exceeded.'); child.kill(); }
    });
    child.on('close', code => {
      clearTimeout(timer);
      if (failure || code !== 0) reject(failure || new Error(`Process failed (${code}): ${(err || out).slice(-8000)}`));
      else resolve(out);
    });
    child.stdin.on('error', () => {});
    child.stdin.end(input);
  });
}
export async function jsonRead(file, fallback) {
  try { return JSON.parse(await readFile(file, 'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return fallback; throw e; }
}
export async function jsonWrite(file, value) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(`${file}.tmp`, JSON.stringify(value, null, 2) + '\n', { mode: 0o600 });
  await rename(`${file}.tmp`, file);
}
export function assertEnglishArtifacts(artifacts, keys = ['solution', 'tests', 'explanation']) {
  // Regression guard for CJK prose; prompts remain responsible for English in general.
  const cjk = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
  for (const key of keys) {
    if (cjk.test(artifacts[key] ?? '')) throw new Error(`Artifact ${key} contains non-English CJK text. Rewrite it in English before saving or publishing.`);
  }
}
function isPidAlive(pid) {
  try { process.kill(pid, 0); return true; }
  catch (error) { return error.code === 'EPERM'; }
}
export async function withRunLock(root, fn, { command = 'aoc', isAlive = isPidAlive } = {}) {
  const lockPath = path.join(root, '.aoc', 'run.lock');
  await mkdir(path.dirname(lockPath), { recursive: true });
  let lock;
  try { lock = await open(lockPath, 'wx', 0o600); }
  catch (error) {
    if (error.code !== 'EEXIST') throw error;
    let info = null;
    try {
      const raw = (await readFile(lockPath, 'utf8')).trim();
      if (raw.startsWith('{')) info = JSON.parse(raw);
      else if (/^\d+$/.test(raw)) info = { pid: Number(raw) };
    } catch { /* ignore unreadable lock metadata */ }
    const pid = Number(info?.pid);
    if (Number.isInteger(pid) && pid > 0) {
      const details = [info.command, info.startedAt ? `started ${info.startedAt}` : null].filter(Boolean).join(', ');
      const suffix = details ? ` (${details})` : '';
      if (isAlive(pid)) throw new Error(`Another run holds .aoc/run.lock (PID ${pid}${suffix ? `, ${details}` : ''}).`);
      throw new Error(`Stale .aoc/run.lock found from PID ${pid}${suffix}, which is no longer running. Verify no run is active before removing it.`);
    }
    throw new Error('Another run holds .aoc/run.lock. After a crash, verify no run is active before removing it.');
  }
  try {
    await lock.writeFile(`${JSON.stringify({ pid: process.pid, command, startedAt: new Date().toISOString() })}\n`);
    return await fn();
  } finally {
    await lock.close();
    await unlink(lockPath);
  }
}
export function extractJsonObject(text) {
  if (typeof text !== 'string') throw new Error('Model response must be text containing a JSON object.');
  const trimmed = text.trim();
  if (!trimmed) throw new Error('Model returned an empty response instead of a JSON object.');
  const parseObject = raw => {
    const value = JSON.parse(raw);
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  };
  try {
    const direct = parseObject(trimmed);
    if (direct) return direct;
  } catch { /* fall through */ }
  const blocks = [...trimmed.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)].map(m => m[1].trim());
  const parsedBlocks = [];
  for (const block of blocks) {
    try {
      const value = parseObject(block);
      if (value) parsedBlocks.push(value);
    } catch { /* ignore non-JSON fences */ }
  }
  if (parsedBlocks.length === 1) return parsedBlocks[0];
  if (parsedBlocks.length > 1) throw new Error('Ambiguous model response: multiple JSON objects found.');
  const objects = [];
  let depth = 0, start = -1, inString = false, escaped = false;
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (depth === 0) {
      if (ch === '{') { depth = 1; start = i; inString = false; escaped = false; }
      continue;
    }
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') { inString = true; continue; }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0 && start >= 0) {
        try {
          const value = parseObject(trimmed.slice(start, i + 1));
          if (value) objects.push(value);
        } catch { /* ignore non-JSON braces */ }
        start = -1;
      }
    }
  }
  if (objects.length === 1) return objects[0];
  if (objects.length > 1) throw new Error('Ambiguous model response: multiple JSON objects found.');
  throw new Error('Model response did not contain a valid JSON object.');
}
export function parseArtifacts(text, mode = 'full') {
  const value = extractJsonObject(text);
  const keys = mode === 'solve' ? ['solution'] : mode === 'finalize' ? ['tests', 'explanation'] : ['solution', 'tests', 'explanation'];
  for (const key of keys) {
    if (typeof value[key] !== 'string' || !value[key].trim() || value[key].length > 200000) throw new Error(`Invalid artifact: ${key}`);
  }
  assertEnglishArtifacts(value, keys);
  return value;
}
export async function generate(task, timeout) {
  return parseArtifacts(await execute(process.execPath, [worker], {
    input: JSON.stringify(task), timeout, env: safeEnv(true),
  }), task?.mode === 'solve' || task?.mode === 'finalize' ? task.mode : 'full');
}
export async function saveSolution(dir, solution) {
  assertEnglishArtifacts({ solution }, ['solution']);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, 'package.json'), '{"type":"module"}\n');
  await writeFile(path.join(dir, 'solution.js'), solution);
}
export async function saveArtifacts(dir, artifacts) {
  assertEnglishArtifacts(artifacts);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, 'package.json'), '{"type":"module"}\n');
  for (const [i, value] of [artifacts.solution, artifacts.tests, artifacts.explanation].entries()) await writeFile(path.join(dir, files[i]), value);
}
export async function runTests(dir, { timeout = 30000 } = {}) {
  // Node permissions reduce accidental filesystem/process access, NOT an OS sandbox.
  const permissions = ['--permission', `--allow-fs-read=${dir}`];
  const seconds = Math.max(1, Math.round(timeout / 1000));
  const report = await execute(process.execPath, [...permissions, '--test', '--test-isolation=none', '--test-reporter=tap', 'solution.test.js'], {
    cwd: dir, timeout, timeoutMessage: `Unit tests timed out after ${seconds}s.`,
  });
  const namedTests = [...report.matchAll(/^# Subtest: (.+)$/gm)].map(m => m[1].trim());
  if (!/# pass [1-9]\d*/.test(report) || !/# fail 0\b/.test(report) || !namedTests.some(name => name !== 'solution.test.js')) throw new Error('No passing tests found.');
  return report;
}
export async function runSolution(dir, input, part, { timeout = 30000 } = {}) {
  const permissions = ['--permission', `--allow-fs-read=${dir}`];
  const seconds = Math.max(1, Math.round(timeout / 1000));
  const script = `import { solve } from './solution.js'; let input=''; for await(const c of process.stdin) input+=c; const a=await solve(input,${part}); if(typeof a==='number'&&!Number.isSafeInteger(a)) throw Error('Unsafe numeric answer'); if(!['number','bigint','string'].includes(typeof a)) throw Error('Invalid answer type'); process.stdout.write(String(a));`;
  const answer = (await execute(process.execPath, [...permissions, '--input-type=module', '-e', script], {
    cwd: dir, input, timeout, timeoutMessage: `Solution timed out after ${seconds}s on puzzle input; optimize the algorithm.`,
  })).trim();
  if (!answer || answer.length > 200 || /\s/.test(answer)) throw new Error('Answer must be a single nonempty token, at most 200 characters.');
  return answer;
}
export async function verify(dir, input, part, { runUnitTests = true, testTimeout = 30000, solutionTimeout = 30000 } = {}) {
  if (runUnitTests) await runTests(dir, { timeout: testTimeout });
  return runSolution(dir, input, part, { timeout: solutionTimeout });
}
export async function readPublishedArtifacts(root, year, day) {
  const dir = path.join(root, String(year), `Day${String(day).padStart(2, '0')}`);
  try {
    for (const p of [path.join(root, String(year)), dir, ...files.map(f => path.join(dir, f))]) {
      if ((await lstat(p)).isSymbolicLink()) throw new Error('Refusing symlink in published artifacts');
    }
    const [solution, tests, explanation] = await Promise.all(files.map(f => readFile(path.join(dir, f), 'utf8')));
    return parseArtifacts(JSON.stringify({ solution, tests, explanation }));
  } catch (e) { if (e.code === 'ENOENT') return null; throw e; }
}
export function git(root, args) { return execute('git', args, { cwd: root }); }
export async function ensureClean(root) {
  if ((await git(root, ['status', '--porcelain'])).trim()) throw new Error('Git worktree is not clean. Commit/stash existing work before using --commit.');
}
export async function snapshotPublishedFiles(root, year, day) {
  const dir = path.join(root, String(year), `Day${String(day).padStart(2, '0')}`);
  for (const parent of [path.dirname(dir), dir]) {
    try { if ((await lstat(parent)).isSymbolicLink()) throw new Error('Refusing symlink in publication path'); }
    catch (e) { if (e.code !== 'ENOENT') throw e; }
  }
  const snapshot = {};
  for (const file of files) {
    try {
      if (!(await lstat(path.join(dir, file))).isFile()) throw new Error('Refusing non-regular publication target');
      snapshot[file] = await readFile(path.join(dir, file), 'utf8');
    } catch (e) { if (e.code !== 'ENOENT') throw e; snapshot[file] = null; }
  }
  return snapshot;
}
export async function publish(root, year, day, work, commit, { rebuild = false, original = null, signal, gitImpl = git } = {}) {
  signal?.throwIfAborted();
  const relative = `${year}/Day${String(day).padStart(2, '0')}`;
  const dest = path.join(root, relative);
  // Refuse symlinks in destination paths, and never overwrite pre-existing JS work.
  for (const p of [path.join(root, String(year)), dest]) {
    try { if ((await lstat(p)).isSymbolicLink()) throw new Error(`Symlink destination refused: ${p}`); }
    catch (e) { if (e.code !== 'ENOENT') throw e; }
  }
  const content = await Promise.all(files.map(f => readFile(path.join(work, f), 'utf8')));
  assertEnglishArtifacts({ solution: content[0], tests: content[1], explanation: content[2] });
  const current = await snapshotPublishedFiles(root, year, day);
  if (rebuild && (!original || files.some(file => !Object.hasOwn(original, file)))) throw new Error('Rebuild publication requires a complete original-file snapshot.');
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    if (current[file] === content[i]) continue;
    if (rebuild ? current[file] !== original[file] : current[file] !== null) throw new Error(`Refusing to overwrite changed file ${path.join(dest, file)}; artifacts remain in .aoc.`);
  }
  if (commit) await ensureClean(root);
  signal?.throwIfAborted();
  await mkdir(dest, { recursive: true });
  for (let i = 0; i < files.length; i++) {
    signal?.throwIfAborted();
    await writeFile(path.join(dest, files[i]), content[i]);
  }
  if (commit) {
    const paths = files.map(f => `${relative}/${f}`);
    const changed = (await gitImpl(root, ['status', '--porcelain', '--', ...paths])).trim();
    if (changed) {
      signal?.throwIfAborted();
      await gitImpl(root, ['add', '--', ...paths]);
      signal?.throwIfAborted();
      await gitImpl(root, ['-c', 'core.hooksPath=/dev/null', 'commit', '--only', '-m', `${rebuild ? 'refactor(aoc): rebuild' : 'feat(aoc): solve'} ${year} day ${String(day).padStart(2, '0')} in JavaScript`, '--', ...paths]);
    }
  }
  signal?.throwIfAborted();
}
