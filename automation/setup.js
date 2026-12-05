import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { readLocalCredentials, saveCredentials, validateCredentials } from './credentials.js';
import { promptGitIdentity, saveGitIdentity } from './git-identity.js';

// Readline handles editing and terminal restoration; the secret never reaches stdout.
export function askTerminal(prompt, { secret = false, input = process.stdin, output = process.stdout } = {}) {
  if (!input.isTTY || !output.isTTY) throw new Error('Setup requires an interactive terminal. For automation, set AOC_SESSION and AOC_USER_AGENT.');
  return new Promise((resolve, reject) => {
    const display = new Writable({ write(chunk, encoding, callback) {
      if (!secret) output.write(chunk, encoding);
      callback();
    } });
    const rl = createInterface({ input, output: display, terminal: true, historySize: 0 });
    let answered = false;
    rl.once('SIGINT', () => rl.close());
    rl.once('close', () => {
      if (secret || !answered) output.write('\n');
      display.end();
      if (!answered) reject(new Error('Setup cancelled; credentials and Git configuration were not changed.'));
    });
    output.write(prompt);
    rl.question('', answer => {
      answered = true;
      rl.close();
      resolve(answer);
    });
  });
}

export async function setupCredentials({ root, ask = askTerminal, log = console.log, env = process.env }) {
  log('AoC credentials and repository Git identity setup (local only; no network requests or model calls).');
  log('Log in at https://adventofcode.com. In browser developer tools, open Application/Storage > Cookies > https://adventofcode.com and copy the session value.');
  log('Do not share the cookie in chat or put it in shell commands. This tool does not need your GitHub password.');
  log('Credentials are saved as PLAINTEXT in Git-ignored .aoc/credentials.json. POSIX mode is 0600; on Windows, protect this directory with your account ACLs.');
  const existing = await readLocalCredentials(root);
  let session;
  while (true) {
    session = (await ask(`AoC session cookie (hidden${existing.session ? '; Enter keeps saved value' : ''}): `, { secret: true })).trim() || existing.session;
    if (session && /^[a-zA-Z0-9]+$/.test(session)) break;
    log('Enter only the session cookie value (letters and digits), without session=.');
  }
  log('User-Agent example: github.com/YOUR_NAME/AdventOfCode (contact: YOU@example.com)');
  let userAgent;
  while (true) {
    userAgent = (await ask(`User-Agent including contact URL/email${existing.userAgent ? ' (Enter keeps saved value)' : ''}: `)).trim() || existing.userAgent;
    try { validateCredentials({ session, userAgent }); break; }
    catch (error) { log(error.message); }
  }
  let configureGit;
  while (true) {
    configureGit = (await ask('Configure Git author identity for this repository? [Y/n]: ')).trim().toLowerCase();
    if (['', 'y', 'yes', 'n', 'no'].includes(configureGit)) break;
    log('Please answer yes or no.');
  }
  const identity = ['n', 'no'].includes(configureGit) ? null : await promptGitIdentity({ root, ask, log });
  const confirmed = (await ask(`Save credentials${identity ? ' and repository-local Git identity' : ''}? [y/N]: `)).trim().toLowerCase();
  if (!['y', 'yes'].includes(confirmed)) {
    log('Setup cancelled; credentials and Git configuration were not changed.');
    return;
  }
  await saveCredentials(root, { session, userAgent });
  log('Saved .aoc/credentials.json. Future solve/doctor runs load it automatically.');
  if (identity) {
    await saveGitIdentity(root, identity);
    log('Saved repository-local Git user.name and user.email. Global Git configuration is unchanged.');
  }
  if (env.AOC_SESSION !== undefined || env.AOC_USER_AGENT !== undefined) {
    log('Note: existing AOC_SESSION/AOC_USER_AGENT environment variables take precedence over saved values.');
  }
  log('Check login with: npm run aoc -- doctor --year 2024 --day 1');
  log('Pi provider authentication is separate and unchanged.');
}
