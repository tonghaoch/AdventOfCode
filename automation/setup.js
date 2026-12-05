import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { readLocalCredentials, saveCredentials, validateCredentials } from './credentials.js';
import { promptGitIdentity, saveGitIdentity } from './git-identity.js';
import { createOutput } from './output.js';

// Keep one readline interface for the whole wizard instead of toggling console
// modes and rebuilding input listeners between questions.
export function createTerminalPrompter({ input = process.stdin, output = process.stdout } = {}) {
  if (!input.isTTY || !output.isTTY) throw new Error('Setup requires an interactive terminal. For automation, set AOC_SESSION and AOC_USER_AGENT.');
  let muted = true, closed = false, pending;
  const display = new Writable({ write(chunk, encoding, callback) {
    if (!muted) output.write(chunk, encoding);
    callback();
  } });
  display.isTTY = true;
  Object.defineProperty(display, 'columns', { get: () => output.columns });
  const resize = () => display.emit('resize');
  output.on('resize', resize);
  const rl = createInterface({ input, output: display, terminal: true, historySize: 0 });
  const cancelled = () => new Error('Setup cancelled; credentials and Git configuration were not changed.');
  rl.on('SIGINT', () => rl.close());
  rl.once('close', () => {
    closed = true;
    output.off('resize', resize);
    if (pending) {
      output.write('\n');
      pending.reject(cancelled());
      pending = undefined;
    }
    display.end();
  });
  return {
    ask(prompt, { secret = false } = {}) {
      if (closed) return Promise.reject(cancelled());
      if (pending) return Promise.reject(new Error('A terminal question is already active.'));
      return new Promise((resolve, reject) => {
        pending = { reject };
        muted = secret;
        if (secret) output.write(prompt);
        // Readline must own the prompt so editing/pasting redraws the full label,
        // rather than erasing a label written separately with output.write().
        rl.question(prompt, answer => {
          muted = true; // Also suppress stray pasted input between questions.
          pending = undefined;
          if (secret) output.write('\n');
          resolve(answer);
        });
      });
    },
    close() { rl.close(); },
  };
}

export async function askTerminal(prompt, { secret = false, ...streams } = {}) {
  const terminal = createTerminalPrompter(streams);
  try { return await terminal.ask(prompt, { secret }); }
  finally { terminal.close(); }
}

export async function setupCredentials({ root, ask, log, env = process.env, input = process.stdin, output = process.stdout }) {
  const terminal = ask ? null : createTerminalPrompter({ input, output });
  const ui = createOutput({ stdout: output, stderr: output, log, env });
  const question = ask ?? terminal.ask;
  try { return await runSetup({ root, ask: (text, options) => question(ui.prompt(text), options), ui, env }); }
  finally { terminal?.close(); }
}

async function runSetup({ root, ask, ui, env }) {
  ui.title('AoC / Setup');
  ui.info('AoC credentials and repository Git identity setup (local only; no network requests or model calls).');
  ui.section('1/4  AoC session');
  ui.detail('Log in at https://adventofcode.com.');
  ui.detail('Browser developer tools > Application/Storage > Cookies > https://adventofcode.com > session');
  ui.detail('Copy only the cookie value. Input is hidden; press Enter after pasting.');
  ui.detail('Do not share the cookie in chat, source files, or shell commands. This tool does not need your GitHub password.');
  ui.warn('Credentials are saved as PLAINTEXT in Git-ignored .aoc/credentials.json.');
  ui.detail('POSIX mode is 0600; on Windows, protect this directory with your account ACLs.');
  const existing = await readLocalCredentials(root);
  let session;
  while (true) {
    session = (await ask(`AoC session cookie (hidden${existing.session ? '; Enter keeps saved value' : ''}): `, { secret: true })).trim() || existing.session;
    if (session && /^[a-zA-Z0-9]+$/.test(session)) break;
    ui.warn('Enter only the session cookie value (letters and digits), without session=.');
  }
  ui.success('Cookie received; login has not been checked.');
  ui.section('2/4  Tool identity');
  ui.detail('User-Agent example: github.com/YOUR_NAME/AdventOfCode (contact: YOU@example.com)');
  let userAgent;
  while (true) {
    userAgent = (await ask(`User-Agent including contact URL/email${existing.userAgent ? ' (Enter keeps saved value)' : ''}: `)).trim() || existing.userAgent;
    try { validateCredentials({ session, userAgent }); break; }
    catch (error) { ui.warn(error.message); }
  }
  ui.section('3/4  Git author');
  let configureGit;
  while (true) {
    configureGit = (await ask('Configure Git author identity for this repository? [Y/n]: ')).trim().toLowerCase();
    if (['', 'y', 'yes', 'n', 'no'].includes(configureGit)) break;
    ui.warn('Please answer yes or no.');
  }
  const identity = ['n', 'no'].includes(configureGit) ? null : await promptGitIdentity({ root, ask, ui });
  ui.section('4/4  Review and save');
  ui.field('Credentials', '.aoc/credentials.json');
  ui.field('Git author', identity ? `${identity.name} <${identity.email}>` : 'Unchanged (Git setup skipped)');
  ui.field('Git scope', 'This repository only');
  ui.note('The cookie is never displayed in this summary.');
  const confirmed = (await ask(`Save credentials${identity ? ' and repository-local Git identity' : ''}? [y/N]: `)).trim().toLowerCase();
  if (!['y', 'yes'].includes(confirmed)) {
    ui.info('Setup cancelled; credentials and Git configuration were not changed.');
    return;
  }
  await saveCredentials(root, { session, userAgent });
  ui.success('Saved .aoc/credentials.json. Future solve/doctor runs load it automatically.');
  if (identity) {
    await saveGitIdentity(root, identity);
    ui.success('Saved repository-local Git user.name and user.email. Global Git configuration is unchanged.');
  }
  if (env.AOC_SESSION !== undefined || env.AOC_USER_AGENT !== undefined) {
    ui.warn('Note: existing AOC_SESSION/AOC_USER_AGENT environment variables take precedence over saved values.');
  }
  ui.section('Next');
  ui.detail('Check login with: npm run aoc -- doctor --year 2024 --day 1');
  ui.info('Pi provider authentication is separate and unchanged.');
}
