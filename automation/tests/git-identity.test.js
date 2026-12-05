import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { readGitIdentity, saveGitIdentity, validateGitIdentity } from '../git-identity.js';
import { readLocalCredentials, saveCredentials } from '../credentials.js';
import { setupCredentials } from '../setup.js';

const identity = { name: 'Test Author', email: '123+test@users.noreply.github.com' };
const credentials = { session: 'privateTestCookie', userAgent: 'test@example.com' };

async function repository(t) {
  const root = await mkdtemp(path.join(tmpdir(), 'aoc-git-setup-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  execFileSync('git', ['init', '--quiet', root]);
  const globalFile = path.join(root, 'test-global-config');
  await writeFile(globalFile, '');
  const env = { ...process.env, GIT_CONFIG_GLOBAL: globalFile, GIT_CONFIG_NOSYSTEM: '1' };
  return { root, globalFile, env };
}
function scripted(answers, logs = []) {
  return { ask: async () => { assert.ok(answers.length); return answers.shift(); }, log: value => logs.push(value), env: {} };
}

test('missing Git identity is reported without writing configuration', async t => {
  const { root, env } = await repository(t);
  const before = await readFile(path.join(root, '.git', 'config'), 'utf8');
  assert.deepEqual(await readGitIdentity(root, env), { name: '', email: '' });
  assert.equal(await readFile(path.join(root, '.git', 'config'), 'utf8'), before);
});

test('local identity overrides inherited global defaults without modifying global configuration', async t => {
  const { root, env, globalFile } = await repository(t);
  const globalConfig = '[user]\n\tname = Global Author\n\temail = global@example.com\n';
  await writeFile(globalFile, globalConfig);
  assert.deepEqual(await readGitIdentity(root, env), { name: 'Global Author', email: 'global@example.com' });
  const unusual = { ...identity, name: '-Test "Quoted" Author & $(literal)' };
  await saveGitIdentity(root, unusual, env);
  assert.deepEqual(await readGitIdentity(root, env), unusual);
  assert.equal(execFileSync('git', ['config', '--local', '--get', 'user.name'], { cwd: root, env, encoding: 'utf8' }).trim(), unusual.name);
  assert.equal(execFileSync('git', ['config', '--local', '--get', 'user.email'], { cwd: root, env, encoding: 'utf8' }).trim(), identity.email);
  assert.equal(await readFile(globalFile, 'utf8'), globalConfig);
});

test('Git identity validation rejects empty or malformed values before writing', async t => {
  const { root, env } = await repository(t);
  await saveGitIdentity(root, identity, env);
  for (const invalid of [
    { ...identity, name: '' }, { ...identity, name: 'bad\nname' }, { ...identity, name: 'Bad <name>' },
    { ...identity, email: 'not-an-email' }, { ...identity, email: 'bad email@example.com' },
    { ...identity, email: 'test@example.com\n' },
  ]) await assert.rejects(saveGitIdentity(root, invalid, env));
  assert.deepEqual(await readGitIdentity(root, env), identity);
  assert.doesNotThrow(() => validateGitIdentity(identity));
});

test('wizard confirms and saves both credentials and repository identity', async t => {
  const { root, env } = await repository(t), logs = [];
  await setupCredentials({ root, ...scripted([credentials.session, credentials.userAgent, '', identity.name, identity.email, 'yes'], logs) });
  assert.deepEqual(await readLocalCredentials(root), credentials);
  assert.deepEqual(await readGitIdentity(root, env), identity);
  assert.match(logs.join('\n'), /Global Git configuration is unchanged/);
  assert.ok(!logs.join('\n').includes(credentials.session));
});

test('wizard can keep current identity and retries invalid input', async t => {
  const { root, env } = await repository(t), logs = [];
  await saveGitIdentity(root, identity, env);
  await setupCredentials({ root, ...scripted([credentials.session, credentials.userAgent, 'invalid', 'yes', 'bad\nname', '', 'not-an-email', '', 'y'], logs) });
  assert.deepEqual(await readGitIdentity(root, env), identity);
  assert.match(logs.join('\n'), /Current effective Git user.name: "Test Author"/);
  assert.match(logs.join('\n'), /Please answer yes or no/);
});

test('declining final confirmation preserves credentials and Git configuration', async t => {
  const { root, env } = await repository(t);
  await saveGitIdentity(root, identity, env);
  await saveCredentials(root, credentials);
  const before = await readFile(path.join(root, '.git', 'config'), 'utf8');
  await setupCredentials({ root, ...scripted(['replacement', 'new@example.com', 'y', 'New Author', 'new@example.com', 'n']) });
  assert.deepEqual(await readLocalCredentials(root), credentials);
  assert.equal(await readFile(path.join(root, '.git', 'config'), 'utf8'), before);
});

test('skipping Git setup leaves local identity unchanged', async t => {
  const { root, env } = await repository(t);
  await saveGitIdentity(root, identity, env);
  const before = await readFile(path.join(root, '.git', 'config'), 'utf8');
  await setupCredentials({ root, ...scripted([credentials.session, credentials.userAgent, 'n', 'y']) });
  assert.equal(await readFile(path.join(root, '.git', 'config'), 'utf8'), before);
});

test('interrupting during Git prompts does not save credentials or Git identity', async t => {
  const { root, env } = await repository(t);
  await saveGitIdentity(root, identity, env);
  const before = await readFile(path.join(root, '.git', 'config'), 'utf8');
  const answers = [credentials.session, credentials.userAgent, 'y'];
  await assert.rejects(setupCredentials({ root, log: () => {}, ask: async () => {
    if (!answers.length) throw new Error('cancelled');
    return answers.shift();
  } }), /cancelled/);
  assert.deepEqual(await readLocalCredentials(root), {});
  assert.equal(await readFile(path.join(root, '.git', 'config'), 'utf8'), before);
});

test('Git errors give actionable messages without raw subprocess output', async t => {
  const { root, env } = await repository(t);
  await rm(path.join(root, '.git'), { recursive: true, force: true });
  await assert.rejects(readGitIdentity(root, env), /Ensure Git is installed/);
  await assert.rejects(saveGitIdentity(root, identity, env), /Cannot finish saving repository-local Git identity/);
});
