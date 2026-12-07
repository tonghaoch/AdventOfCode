import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdir, rename, lstat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const files = ['solution.js', 'solution.test.js', 'README.md'];
export const worker = fileURLToPath(new URL('./pi-worker.js', import.meta.url));
export function safeEnv(forPi = false) {
  if (forPi) return Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^AOC_|^NODE_OPTIONS$|^NODE_PATH$/i.test(key)));
  return Object.fromEntries(Object.entries(process.env).filter(([key]) => /^(PATH|SystemRoot|WINDIR|TEMP|TMP|PATHEXT)$/i.test(key)));
}
export function execute(command, args, { cwd, input = '', timeout = 30000, env = safeEnv(), maxBuffer = 2_000_000 } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, env, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    let out = '', err = '', failure;
    const timer = setTimeout(() => { failure = new Error('Process timeout.'); child.kill(); }, timeout);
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
export function parseArtifacts(text, mode = 'full') {
  const clean = text.trim().replace(/^```(?:json)?\s*/, '').replace(/\s*```$/, '');
  const value = JSON.parse(clean);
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
export async function runTests(dir) {
  // Node permissions reduce accidental filesystem/process access, NOT an OS sandbox.
  const permissions = ['--permission', `--allow-fs-read=${dir}`];
  const report = await execute(process.execPath, [...permissions, '--test', '--test-isolation=none', '--test-reporter=tap', 'solution.test.js'], { cwd: dir });
  const namedTests = [...report.matchAll(/^# Subtest: (.+)$/gm)].map(m => m[1].trim());
  if (!/# pass [1-9]\d*/.test(report) || !/# fail 0\b/.test(report) || !namedTests.some(name => name !== 'solution.test.js')) throw new Error('No passing tests found.');
  return report;
}
export async function runSolution(dir, input, part) {
  const permissions = ['--permission', `--allow-fs-read=${dir}`];
  const script = `import { solve } from './solution.js'; let input=''; for await(const c of process.stdin) input+=c; const a=await solve(input,${part}); if(typeof a==='number'&&!Number.isSafeInteger(a)) throw Error('Unsafe numeric answer'); if(!['number','bigint','string'].includes(typeof a)) throw Error('Invalid answer type'); process.stdout.write(String(a));`;
  const answer = (await execute(process.execPath, [...permissions, '--input-type=module', '-e', script], { cwd: dir, input })).trim();
  if (!answer || answer.length > 200 || /\s/.test(answer)) throw new Error('Answer must be a single nonempty token, at most 200 characters.');
  return answer;
}
export async function verify(dir, input, part, { runUnitTests = true } = {}) {
  if (runUnitTests) await runTests(dir);
  return runSolution(dir, input, part);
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
