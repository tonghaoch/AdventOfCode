import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { mkdir, open, unlink } from 'node:fs/promises';
import path from 'node:path';
import { AocClient } from './aoc.js';
import { loadCredentials } from './credentials.js';
import { setupCredentials } from './setup.js';
import { ensureClean } from './runtime.js';
import { solveDay } from './solver.js';
import { diagnoseDay } from './doctor.js';
import { auditYear, detectFinalDay } from './audit-year.js';
import { rebuildDay, rebuildCache } from './rebuild.js';
import { claimFinalStar } from './final-claim.js';
import { releaseTime, waitForPuzzleRelease } from './wait.js';
import { PiRunner } from './pi-runner.js';
import { createTiming } from './timing.js';
import { normalizeCancellation, exitCodeFor } from './cancellation.js';
import { output, createOutput } from './output.js';
import { DEFAULT_PROVIDER, DEFAULT_MODEL, DEFAULT_THINKING, PART2_THINKING } from './settings.js';

const help = `Commands
  npm run aoc -- setup
  npm run aoc -- solve --year 2024 --day 12
  npm run aoc -- solve --year 2024 --day 12 --submit --commit
  npm run aoc -- solve --year 2024 --pending --submit --commit
  npm run aoc -- solve --year 2024 --rebuild --submit --commit
  npm run aoc -- doctor --year 2025 --day 1
  npm run aoc -- solve --year 2026 --day 1 --wait --submit --commit

Configuration
Credentials: run setup, or set AOC_SESSION and AOC_USER_AGENT (contact URL/email).
setup also offers repository-local Git user.name/user.email configuration.
Environment variables override the Git-ignored local .aoc/credentials.json.
Pi uses github-copilot/gpt-6.2-astra (part 1: medium, part 2: high; speed-solve then finalize tests/docs) and local credentials, without extensions/tools.

Options
--attempts N       Maximum cumulative attempts per part (default 3)
--timeout N        Timeout in seconds per Pi invocation (default 600); excludes release waiting
--wait             Wait for one --day to unlock at 00:00 EST (05:00 UTC).
                   Prewarm Pi at T-120s; puzzle probes target T+1s, +3s, +5s, +7s, +9s.
                   Requires solve + --day; cannot combine with --pending.
--submit           Permit real AoC answer submissions and automatic final-star claiming
--retry-uncertain  Explicitly authorize one retry of a saved uncertain candidate;
                   requires --submit and --day, rechecks online state and local code
--commit           Commit verified solutions locally; requires --submit or --rebuild and clean Git
--rebuild          Rewrite released puzzles, including solved ones; resumes its own cache.
                   Optional --day limits scope; cannot combine with --pending.
                   Accepted answers are checked locally, never resubmitted.
--pending          Visit all released days; skip solved parts and recover local artifacts

Safety and diagnostics
doctor performs a read-only authenticated GET and prints status without cookie/answers.
AoC requests use a two-second default start interval; server cooldowns still apply.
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
  if (values.help || !positionals.length) {
    output.title('AoC + Pi / Help (Node.js 24.11+)');
    const lines = help.split('\n');
    for (let index = 0; index < lines.length; index++) {
      const line = lines[index];
      if (['Commands', 'Configuration', 'Options', 'Safety and diagnostics'].includes(line)) output.section(line);
      else if (line.startsWith('--')) {
        const [flag, first] = line.split(/ {2,}/);
        let description = first;
        while (lines[index + 1]?.startsWith('                   ')) description += ` ${lines[++index].trim()}`;
        output.field(flag, description, 20);
      } else if (line.trim()) output.detail(line);
    }
    return;
  }
  if (positionals.length !== 1 || !['setup', 'solve', 'doctor'].includes(positionals[0])) throw new Error('Expected command: setup, solve or doctor. Use --help.');
  const root = fileURLToPath(new URL('../', import.meta.url));
  if (positionals[0] === 'setup') {
    if (process.argv.slice(2).some(arg => arg !== 'setup')) throw new Error('setup does not accept options. Use npm run aoc -- setup.');
    return setupCredentials({ root });
  }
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
  const { session, userAgent } = await loadCredentials(root);
  const cancellation = new AbortController();
  const client = new AocClient({ session, userAgent, signal: cancellation.signal,
    onRedirect: ({ status, fromMethod, nextMethod }) => createOutput({ stdout: process.stderr }).info(`AoC HTTP ${status}: ${fromMethod} -> same-origin HTTPS ${nextMethod} (answer POST not replayed)`),
  });
  // Do not expose the cookie to Pi, even through inherited environment variables.
  delete process.env.AOC_SESSION;
  const account = createHash('sha256').update(session).digest('hex').slice(0, 16);
  const cache = path.join(root, '.aoc', account);
  if (doctor) {
    const diagnostics = createOutput({ stdout: process.stderr });
    diagnostics.title(`AoC / Doctor ${year} / Day ${day}`);
    diagnostics.run('Checking AoC login and completion via GET only; no model or submission.');
    const report = await diagnoseDay({ client, cache: values.rebuild ? rebuildCache(cache) : cache, year, day });
    diagnostics.success('Authenticated GET completed.');
    if (report.nextAction.startsWith('MANUAL_REVIEW')) diagnostics.warn(report.nextAction);
    else diagnostics.info(report.nextAction);
    output.json(report);
    return;
  }
  output.title(`AoC / ${values.rebuild ? 'Rebuild' : 'Solve'} ${year} / ${batch ? 'Released days' : `Day ${day}`}`);
  output.field('Submission', values.submit ? 'Enabled (real AoC requests)' : 'Disabled');
  output.field('Git commit', values.commit ? 'Enabled (local only; never push)' : 'Disabled');
  output.field('Model', `${DEFAULT_PROVIDER}/${DEFAULT_MODEL} / part 1: ${DEFAULT_THINKING}, part 2: ${PART2_THINKING}`);
  output.field('Attempts', `${attempts} per part`);
  output.field('Timeout', `${timeout / 1000}s per Pi invocation; excludes release waiting`);
  const timing = createTiming({ releaseAt: values.wait ? releaseTime(year, day) : null });
  const timingFile = path.join(cache, 'timings', `${year}-${values.day ?? 'batch'}-${Date.now()}-${process.pid}.json`);
  const runner = new PiRunner({ signal: cancellation.signal, onEvent: timing.mark });
  const cancel = () => {
    const error = new Error('Run cancelled; prepared Pi and pending HTTP work are being stopped.');
    error.code = 'RUN_CANCELLED';
    cancellation.abort(error);
    runner.dispose();
  };
  process.once('SIGINT', cancel); process.once('SIGTERM', cancel);
  try {
    let initialPuzzle;
    if (values.wait) {
      if (values.commit) await ensureClean(root);
      initialPuzzle = await waitForPuzzleRelease({ client, year, day, signal: cancellation.signal,
        prepare: () => runner.start(), isPrepared: () => runner.isReady(), onEvent: timing.mark });
    }
    await mkdir(cache, { recursive: true });
    const lockPath = path.join(root, '.aoc', 'run.lock');
    let lock;
    try { lock = await open(lockPath, 'wx', 0o600); }
    catch (e) { if (e.code === 'EEXIST') throw new Error('Another run holds .aoc/run.lock. After a crash, verify no run is active before removing it.'); throw e; }
    try {
      await lock.writeFile(String(process.pid));
      cancellation.signal.throwIfAborted();
      if (values.commit) await ensureClean(root);
      // A validated direct puzzle GET replaces the old calendar preflight.
      const days = initialPuzzle ? [day] : await client.calendar(year);
      if (values.day && !days.includes(day)) throw new Error('Requested day is not released or not found.');
      const runDay = values.rebuild ? rebuildDay : solveDay;
      if (values.rebuild) output.info('Rebuild mode: using an isolated resumable run; old solutions and accepted answers are not supplied to Pi.');
      for (const target of batch ? days : [day]) await runDay({
        root, cache, client, year, day: target, initialPuzzle, signal: cancellation.signal, onEvent: timing.mark,
        submit: !!values.submit, commit: !!values.commit, attempts, timeout, retryUncertain: !!values['retry-uncertain'],
        generateImpl: (task, limit) => runner.generate(task, limit),
        finalizeEvent: () => claimFinalStar({ client, cache, year, day: target, allowSubmit: !!values.submit, retryUncertain: !!values['retry-uncertain'] }),
      });
      if (batch) {
        const auditCache = values.rebuild ? rebuildCache(cache) : cache;
        const finalDay = await detectFinalDay({ cache: auditCache, year });
        if (finalDay && days.includes(finalDay)) {
          const audit = await auditYear({ root, cache: auditCache, year });
          output.section('Year-end audit (cached site state and last-fetched remote refs)');
          output.json({ ...audit.summary, finalStar: audit.days.at(-1).finalStar, ahead: audit.ahead, behind: audit.behind });
        }
      }
      cancellation.signal.throwIfAborted();
      timing.mark('run_finished', { status: 'complete' });
      output.success('Run finished. See per-day results above for local verification versus AoC acceptance. No push was performed.');
    } finally { await lock.close(); await unlink(lockPath); }
  } catch (error) {
    timing.mark('run_finished', { status: cancellation.signal.aborted ? 'cancelled' : 'failed' });
    throw normalizeCancellation(error, cancellation.signal);
  } finally {
    cancellation.abort(); runner.dispose();
    process.removeListener('SIGINT', cancel); process.removeListener('SIGTERM', cancel);
    try { await timing.flush(timingFile); }
    catch { output.warn('Unable to persist timing diagnostics.'); }
  }
}
main().catch(error => {
  const code = exitCodeFor(error);
  if (code === 130) output.warn(error.message);
  else output.error(error.message);
  process.exitCode = code;
});
