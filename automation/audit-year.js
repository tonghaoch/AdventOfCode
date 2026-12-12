import { lstat } from 'node:fs/promises';
import path from 'node:path';
import { output } from './output.js';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { files, git, jsonRead } from './runtime.js';
import { isFinalPuzzle, knownFinalDay } from './finale.js';

export async function detectFinalDay({ cache, year }) {
  const known = knownFinalDay(year);
  if (known !== null) return known;
  if (!Number.isInteger(year) || year < 2015) return null;
  const bases = path.basename(cache) === 'rebuild-v1' ? [cache, path.dirname(cache)] : [cache];
  for (const base of bases) {
    for (let day = 25; day >= 1; day--) {
      const dir = path.join(base, String(year), String(day));
      const state = await jsonRead(path.join(dir, 'state.json'), null);
      const puzzle = await jsonRead(path.join(dir, 'puzzle.json'), null);
      if (state?.finalStar || (puzzle && isFinalPuzzle(puzzle, year, day))) return day;
    }
  }
  return null;
}

// Read-only local audit. Refresh remote-tracking refs with git fetch before using it.
export async function auditYear({ root, cache, year }) {
  const lastDay = await detectFinalDay({ cache, year });
  if (!lastDay) throw new Error('No known event schedule; do not infer completion from released days.');
  let remoteKnown = false, ahead = null, behind = null;
  try {
    await git(root, ['rev-parse', '--verify', 'refs/remotes/origin/master']);
    remoteKnown = true;
    [behind, ahead] = (await git(root, ['rev-list', '--left-right', '--count', 'origin/master...HEAD'])).trim().split(/\s+/).map(Number);
  } catch { /* A repository without a fetched origin/master is still auditable locally. */ }
  const days = [];
  const accountCache = path.basename(cache) === 'rebuild-v1' ? path.dirname(cache) : cache;
  for (let day = 1; day <= lastDay; day++) {
    const relative = `${year}/Day${String(day).padStart(2, '0')}`;
    const paths = files.map(file => `${relative}/${file}`);
    const missing = [];
    for (const file of paths) {
      try { if (!(await lstat(path.join(root, file))).isFile()) missing.push(file); }
      catch (e) { if (e.code === 'ENOENT') missing.push(file); else throw e; }
    }
    const tracked = new Set((await git(root, ['ls-tree', '-r', '--name-only', 'HEAD', '--', ...paths])).trim().split('\n'));
    const committed = !missing.length && paths.every(file => tracked.has(file)) && !(await git(root, ['status', '--porcelain', '--', ...paths])).trim();
    const remoteMatches = remoteKnown && committed && !(await git(root, ['diff', '--name-only', 'HEAD', 'origin/master', '--', ...paths])).trim();
    const dir = path.join(cache, String(year), String(day));
    const state = await jsonRead(path.join(dir, 'state.json'), { parts: {} });
    const puzzle = await jsonRead(path.join(dir, 'puzzle.json'), { answers: [] });
    const computationalParts = day === lastDay ? 1 : 2;
    const claim = await jsonRead(path.join(accountCache, String(year), String(day), 'final-claim.json'), null);
    days.push({ day, missing, committed: !!committed, remoteMatches: !!remoteMatches, publishedInState: !!state.published,
      cachedAcceptedParts: Math.min(puzzle.answers?.length || 0, computationalParts), computationalParts,
      pendingSubmissions: Object.values(state.parts ?? {}).filter(p => p.inflight).length + Number(!!claim?.inflight),
      pendingFinalClaim: !!claim?.inflight,
      ...(day === lastDay ? { finalStar: state.finalStar?.status ?? 'unknown', completionEvidence: state.finalStar?.evidence ?? null } : {}),
    });
  }
  return { year, evidence: 'Local files and cached AoC state only; no live login or network request.',
    remoteRef: remoteKnown ? 'origin/master (last fetched)' : null, ahead, behind,
    summary: { days: lastDay, committedDays: days.filter(d => d.committed).length, remoteMatchingDays: days.filter(d => d.remoteMatches).length,
      acceptedComputationalParts: days.reduce((n, d) => n + d.cachedAcceptedParts, 0), expectedComputationalParts: lastDay * 2 - 1,
      pendingSubmissions: days.reduce((n, d) => n + d.pendingSubmissions, 0) }, days };
}
async function main() {
  const { values } = parseArgs({ options: { cache: { type: 'string' }, year: { type: 'string' } } });
  if (!values.cache) throw new Error('Specify --cache with the local account-cache path, not a session cookie');
  output.json(await auditYear({ root: fileURLToPath(new URL('../', import.meta.url)), cache: path.resolve(values.cache), year: Number(values.year) }));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(e => { output.error(e.message); process.exitCode = 1; });
