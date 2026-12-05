import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createOutput } from './output.js';

const execFileAsync = promisify(execFile);

async function git(root, args, env) {
  return execFileAsync('git', args, { cwd: root, env, windowsHide: true });
}

export function validateGitIdentity({ name, email }) {
  if (typeof name !== 'string' || !name.trim() || /[\x00-\x1f\x7f<>]/.test(name)) {
    throw new Error('Enter a non-empty Git author name without control characters or angle brackets.');
  }
  if (typeof email !== 'string' || email !== email.trim() || !/^[^\s<>@\x00-\x1f\x7f]+@[^\s<>@\x00-\x1f\x7f]+$/.test(email)) {
    throw new Error('Enter a Git author email such as you@example.com or your GitHub noreply address.');
  }
}

export async function readGitIdentity(root, env = process.env) {
  try { await git(root, ['rev-parse', '--git-dir'], env); }
  catch { throw new Error('Cannot inspect Git identity. Ensure Git is installed and this directory is a repository.'); }
  const identity = {};
  for (const field of ['name', 'email']) {
    try {
      const { stdout } = await git(root, ['config', '--get', `user.${field}`], env);
      identity[field] = stdout.replace(/\r?\n$/, '');
    } catch (error) {
      if (error.code === 1) identity[field] = '';
      else throw new Error('Cannot read Git identity. Check repository configuration and permissions.');
    }
  }
  return identity;
}

export async function promptGitIdentity({ root, ask, log, ui = createOutput({ log }), env = process.env }) {
  const current = await readGitIdentity(root, env);
  ui.detail(`Current effective Git user.name: ${current.name ? JSON.stringify(current.name) : '(not set)'}`);
  ui.detail(`Current effective Git user.email: ${current.email ? JSON.stringify(current.email) : '(not set)'}`);
  ui.info('Git author identity is not a login. It is included in commits; use a GitHub noreply email if you prefer privacy.');
  ui.detail('Saving writes user.name and user.email with git config --local for this repository only, never --global.');
  let name, email;
  while (true) {
    name = (await ask(`Git author name${current.name ? ' (Enter keeps current value)' : ''}: `)).trim() || current.name;
    try { validateGitIdentity({ name, email: 'placeholder@example.com' }); break; }
    catch (error) { ui.warn(error.message); }
  }
  while (true) {
    email = (await ask(`Git author email${current.email ? ' (Enter keeps current value)' : ''}: `)).trim() || current.email;
    try { validateGitIdentity({ name, email }); break; }
    catch (error) { ui.warn(error.message); }
  }
  ui.detail(`Git identity to save locally: ${JSON.stringify(name)} <${email}>`);
  return { name, email };
}

export async function saveGitIdentity(root, identity, env = process.env) {
  validateGitIdentity(identity);
  try {
    // Argument arrays avoid shell interpretation of names and email addresses.
    for (const field of ['name', 'email']) {
      await git(root, ['config', '--local', '--replace-all', '--', `user.${field}`, identity[field]], env);
    }
  } catch {
    throw new Error('Cannot finish saving repository-local Git identity; one field may already be updated. Check git config --local --get user.name and user.email, then rerun setup.');
  }
}
