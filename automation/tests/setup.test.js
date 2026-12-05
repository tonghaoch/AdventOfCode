import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { spawnSync } from 'node:child_process';
import { credentialsPath, loadCredentials, readLocalCredentials, saveCredentials } from '../credentials.js';
import { askTerminal, setupCredentials } from '../setup.js';

const credentials = { session: 'privateTestCookie123', userAgent: 'aoc-test (contact: test@example.com)' };
async function temporaryRoot(t) {
  const root = await mkdtemp(path.join(tmpdir(), 'aoc-setup-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}
function scripted(answers, logs = []) {
  return { ask: async () => { assert.ok(answers.length); return answers.shift(); }, log: line => logs.push(line), env: {} };
}

test('credentials round trip, atomic replacement, and restrictive POSIX mode', async t => {
  const root = await temporaryRoot(t);
  await saveCredentials(root, credentials);
  assert.deepEqual(await loadCredentials(root, {}), credentials);
  await saveCredentials(root, { ...credentials, session: 'replacement' });
  assert.equal((await readLocalCredentials(root)).session, 'replacement');
  assert.deepEqual(await readdir(path.join(root, '.aoc')), ['credentials.json']);
  if (process.platform !== 'win32') assert.equal((await stat(credentialsPath(root))).mode & 0o777, 0o600);
});

test('environment overrides each saved field and complete environment needs no local file', async t => {
  const root = await temporaryRoot(t);
  await saveCredentials(root, credentials);
  assert.deepEqual(await loadCredentials(root, { AOC_SESSION: 'override' }), { ...credentials, session: 'override' });
  assert.deepEqual(await loadCredentials(root, { AOC_USER_AGENT: 'override@example.com' }), { ...credentials, userAgent: 'override@example.com' });
  await writeFile(credentialsPath(root), 'invalid private data');
  assert.deepEqual(await loadCredentials(root, { AOC_SESSION: credentials.session, AOC_USER_AGENT: credentials.userAgent }), credentials);
  await assert.rejects(loadCredentials(root, { AOC_SESSION: '' }));
});

test('missing and malformed configuration errors never include stored secrets', async t => {
  const root = await temporaryRoot(t);
  await assert.rejects(loadCredentials(root, {}), /npm run aoc -- setup/);
  await saveCredentials(root, credentials);
  for (const text of ['{"session":"privateTestCookie123"', 'null', '[]', '{"session":"secret","userAgent":"bad\\nheader"}']) {
    await writeFile(credentialsPath(root), text);
    await assert.rejects(readLocalCredentials(root), error => error.message.startsWith('Invalid .aoc/credentials.json') && !error.message.includes(credentials.session));
  }
});

test('setup saves only after confirmation and logs no cookie', async t => {
  const root = await temporaryRoot(t), logs = [];
  await setupCredentials({ root, ...scripted([credentials.session, credentials.userAgent, 'n', 'yes'], logs) });
  assert.deepEqual(await loadCredentials(root, {}), credentials);
  assert.ok(!logs.join('\n').includes(credentials.session));
  assert.match(logs.join('\n'), /PLAINTEXT/);
});

test('setup retries invalid fields without logging cookie values', async t => {
  const root = await temporaryRoot(t), logs = [];
  await setupCredentials({ root, ...scripted(['session=privateTestCookie123', credentials.session, '', 'bad\nheader', credentials.userAgent, 'n', 'y'], logs) });
  assert.deepEqual(await loadCredentials(root, {}), credentials);
  assert.ok(!logs.join('\n').includes(credentials.session));
});

test('declining first-time setup does not create a credential file', async t => {
  const root = await temporaryRoot(t);
  await setupCredentials({ root, ...scripted([credentials.session, credentials.userAgent, 'n', 'n']) });
  assert.deepEqual(await readLocalCredentials(root), {});
  assert.deepEqual(await readdir(root), []);
});

test('setup can retain saved values and warns about environment precedence', async t => {
  const root = await temporaryRoot(t), logs = [];
  await saveCredentials(root, credentials);
  await setupCredentials({ root, ...scripted(['', '', 'n', 'y'], logs), env: { AOC_SESSION: 'override' } });
  assert.deepEqual(await loadCredentials(root, {}), credentials);
  assert.match(logs.join('\n'), /take precedence/);
});

test('declining or interrupting setup preserves the existing file', async t => {
  const root = await temporaryRoot(t);
  await saveCredentials(root, credentials);
  const original = await readFile(credentialsPath(root), 'utf8');
  await setupCredentials({ root, ...scripted(['replacement', credentials.userAgent, 'n', '']) });
  assert.equal(await readFile(credentialsPath(root), 'utf8'), original);
  await assert.rejects(setupCredentials({ root, log: () => {}, ask: async () => { throw new Error('cancelled'); } }), /cancelled/);
  assert.equal(await readFile(credentialsPath(root), 'utf8'), original);
});

test('invalid credentials cannot overwrite a saved file', async t => {
  const root = await temporaryRoot(t);
  await saveCredentials(root, credentials);
  await assert.rejects(saveCredentials(root, { ...credentials, session: 'session=secret' }), /without session=/);
  await assert.rejects(saveCredentials(root, { ...credentials, userAgent: 'bad\r\nheader' }), /ASCII/);
  assert.deepEqual(await readLocalCredentials(root), credentials);
});

function terminal() {
  const input = new PassThrough(), output = new PassThrough();
  input.isTTY = output.isTTY = true;
  input.setRawMode = value => { input.isRaw = value; };
  let text = '';
  output.on('data', chunk => { text += chunk; });
  return { input, output, text: () => text };
}

test('secret terminal prompt never echoes the cookie and restores raw mode', async () => {
  const tty = terminal();
  const answer = askTerminal('Cookie: ', { ...tty, secret: true });
  tty.input.write(`${credentials.session}\r`);
  assert.equal(await answer, credentials.session);
  assert.equal(tty.text(), 'Cookie: \n');
  assert.equal(tty.input.isRaw, false);
});

test('Ctrl-C and EOF cancel terminal prompts and restore raw mode', async () => {
  for (const cancel of [input => input.write('\x03'), input => input.end()]) {
    const tty = terminal();
    const answer = askTerminal('Cookie: ', { ...tty, secret: true });
    cancel(tty.input);
    await assert.rejects(answer, /cancelled/);
    assert.equal(tty.input.isRaw, false);
  }
});

test('CLI setup works without year/day and refuses non-interactive input', () => {
  const result = spawnSync(process.execPath, ['automation/cli.js', 'setup'], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /interactive terminal/);
  const invalid = spawnSync(process.execPath, ['automation/cli.js', 'setup', '--submit'], { encoding: 'utf8' });
  assert.equal(invalid.status, 1);
  assert.match(invalid.stderr, /does not accept options/);
});
