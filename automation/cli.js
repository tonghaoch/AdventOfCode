import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { mkdir, open, unlink } from 'node:fs/promises';
import path from 'node:path';
import { AocClient } from './aoc.js';
import { ensureClean } from './runtime.js';
import { solveDay } from './solver.js';
import { diagnoseDay } from './doctor.js';
import { auditYear } from './audit-year.js';
import { isFinalDay } from './finale.js';
import { rebuildDay, rebuildCache } from './rebuild.js';
import { claimFinalStar } from './final-claim.js';
import { releaseTime, waitWithSignals } from './wait.js';

const help = `AoC + Pi (Node.js 24.11+)
  npm run aoc -- solve --year 2024 --day 12
  npm run aoc -- solve --year 2024 --day 12 --submit --commit
  npm run aoc -- solve --year 2024 --pending --submit --commit
  npm run aoc -- solve --year 2024 --rebuild --submit --commit
  npm run aoc -- doctor --year 2025 --day 1
  npm run aoc -- solve --year 2026 --day 1 --wait --submit --commit

Required environment: AOC_SESSION, AOC_USER_AGENT (include contact URL/email).
Pi uses github-copilot/gpt-6.2-astra + high and local credentials, without extensions/tools.
--attempts N       Maximum cumulative attempts per part (default 3)
--timeout N        Timeout in seconds per Pi invocation (default 600); excludes release waiting
--wait             Wait for one --day to unlock at 00:00 EST (05:00 UTC).
                   No Pi calls or pre-release polling; bounded checks after release.
                   Requires solve + --day; cannot combine with --pending.
--submit           Permit real AoC answer submissions and automatic final-star claiming
--retry-uncertain  Explicitly authorize one retry of a saved uncertain candidate;
                   requires --submit and --day, rechecks online state and local code
--commit           Commit verified solutions locally; requires --submit or --rebuild and clean Git
--rebuild          Rewrite released puzzles, including solved ones; resumes its own cache.
                   Optional --day limits scope; cannot combine with --pending.
                   Accepted answers are checked locally, never resubmitted.
--pending          Visit all released days; skip solved parts and recover local artifacts
doctor performs a read-only authenticated GET and prints status without cookie/answers.
No push is performed. Unknown submission results stop for manual reconciliation.
Generated code runs with Node permissions, NOT an OS sandbox. See automation/README.md.
`;

async function main() {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: {
    year: { type: 'string' }, day: { type: 'string' }, pending: { type: 'boolean' },
    submit: { type: 'boolean' }, commit: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
    'retry-uncertain': { type: 'boolean' }, rebuild: { type: 'boolean' }, wait: { type: 'boolean' },
    attempts: { type: 'string', default: '3' }, timeout: { type: 'string', default: '600' },
  } });
  if (values.help || !positionals.length) return console.log(help);
  if (positionals.length !== 1 || !['solve', 'doctor'].includes(positionals[0])) throw new Error('Expected command: solve or doctor. Use --help.');
  const doctor = positionals[0] === 'doctor';
  if (values.wait && (doctor || !values.day || values.pending)) throw new Error('--wait requires solve and a single --day; doctor and --pending are not supported.');
  if (doctor && (values.submit || values.commit || values.pending || values['retry-uncertain'] || !values.day)) throw new Error('doctor requires --year and --day; --submit, --commit and --pending are not allowed.');
  const year = Number(values.year), day = Number(values.day);
  const attempts = Number(values.attempts), timeout = Number(values.timeout) * 1000;
  if (!Number.isInteger(year) || year < 2015 || year > new Date().getUTCFullYear()) throw new Error('Invalid year.');
  if (values.rebuild && values.pending) throw new Error('--rebuild and --pending are mutually exclusive.');
  if (!values.rebuild && !!values.day === !!values.pending) throw new Error('Specify --day, --pending, or --rebuild.');
  const batch = !!values.pending || (!!values.rebuild && !values.day);
  if (values.day && (!Number.isInteger(day) || day < 1 || day > 25)) throw new Error('Invalid day.');
  if (values.wait) releaseTime(year, day); // Reject known nonexistent days before credentials or networking.
  if (!Number.isInteger(attempts) || attempts < 1 || attempts > 20 || !Number.isSafeInteger(timeout) || timeout < 1000 || timeout > 3600000) throw new Error('Invalid attempts (1–20) or timeout (1–3600 seconds).');
  if (values.commit && !values.submit && !values.rebuild) throw new Error('--commit requires --submit or --rebuild.');
  if (values['retry-uncertain'] && (!values.submit || !values.day || values.pending)) throw new Error('--retry-uncertain requires --submit and a single --day.');
  const root = fileURLToPath(new URL('../', import.meta.url));
  const session = process.env.AOC_SESSION;
  const client = new AocClient({ session, userAgent: process.env.AOC_USER_AGENT,
    onRedirect: ({ status, fromMethod, nextMethod }) => console.log(`AoC HTTP ${status}: ${fromMethod} -> same-origin HTTPS ${nextMethod} (answer POST not replayed)`),
  });
  // Do not expose the cookie to Pi, even through inherited environment variables.
  delete process.env.AOC_SESSION;
  const account = createHash('sha256').update(session).digest('hex').slice(0, 16);
  const cache = path.join(root, '.aoc', account);
  if (doctor) {
    console.log('Checking AoC login and completion via GET only; no model or submission.');
    console.log(JSON.stringify(await diagnoseDay({ client, cache: values.rebuild ? rebuildCache(cache) : cache, year, day }), null, 2));
    return;
  }
  let releasedDays;
  if (values.wait) {
    if (values.commit) await ensureClean(root); // Fail fast, and recheck after waiting below.
    releasedDays = await waitWithSignals({ client, year, day });
  }
  // Waiting holds no run lock and writes no task state. Acquire the usual lock
  // only after release confirmation; another active solver still causes refusal.
  await mkdir(cache, { recursive: true });
  const lockPath = path.join(root, '.aoc', 'run.lock');
  let lock;
  try { lock = await open(lockPath, 'wx', 0o600); }
  catch (e) { if (e.code === 'EEXIST') throw new Error('Another run holds .aoc/run.lock. After a crash, verify no run is active before removing it.'); throw e; }
  try {
    await lock.writeFile(String(process.pid));
    if (values.commit) await ensureClean(root);
    const days = releasedDays ?? await client.calendar(year);
    if (values.day && !days.includes(day)) throw new Error('Requested day is not released or not found.');
    const runDay = values.rebuild ? rebuildDay : solveDay;
    if (values.rebuild) console.log('Rebuild mode: using an isolated resumable run; old solutions and accepted answers are not supplied to Pi.');
    for (const target of batch ? days : [day]) await runDay({
      root, cache, client, year, day: target, submit: !!values.submit, commit: !!values.commit, attempts, timeout, retryUncertain: !!values['retry-uncertain'],
      finalizeEvent: () => claimFinalStar({ client, cache, year, day: target, allowSubmit: !!values.submit, retryUncertain: !!values['retry-uncertain'] }),
    });
    if (batch && days.some(target => isFinalDay(year, target))) {
      const audit = await auditYear({ root, cache: values.rebuild ? rebuildCache(cache) : cache, year });
      console.log('Year-end audit (cached site state and last-fetched remote refs):');
      console.log(JSON.stringify({ ...audit.summary, finalStar: audit.days.at(-1).finalStar, ahead: audit.ahead, behind: audit.behind }, null, 2));
    }
  } finally { await lock.close(); await unlink(lockPath); }
}
main().catch(error => { console.error(`Error: ${error.message}`); process.exitCode = error.code === 'WAIT_CANCELLED' ? 130 : 1; });
