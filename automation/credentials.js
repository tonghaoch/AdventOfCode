import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';

export const credentialsPath = root => path.join(root, '.aoc', 'credentials.json');

export function validateCredentials({ session, userAgent }) {
  if (typeof session !== 'string' || !/^[a-zA-Z0-9]+$/.test(session)) {
    throw new Error('Enter only the AoC session cookie value (letters and digits), without session=.');
  }
  if (typeof userAgent !== 'string' || !userAgent.trim() || /[^\x20-\x7e]/.test(userAgent)) {
    throw new Error('Enter a printable ASCII User-Agent with a contact URL or email.');
  }
}

export async function readLocalCredentials(root) {
  let text;
  try { text = await readFile(credentialsPath(root), 'utf8'); }
  catch (error) {
    if (error.code === 'ENOENT') return {};
    throw new Error('Cannot read .aoc/credentials.json. Check local file permissions.');
  }
  try {
    const credentials = JSON.parse(text);
    validateCredentials(credentials);
    return { session: credentials.session, userAgent: credentials.userAgent };
  } catch {
    throw new Error('Invalid .aoc/credentials.json. Remove or repair it, then run npm run aoc -- setup.');
  }
}

export async function loadCredentials(root, env = process.env) {
  const local = env.AOC_SESSION !== undefined && env.AOC_USER_AGENT !== undefined
    ? {} : await readLocalCredentials(root);
  const credentials = {
    session: env.AOC_SESSION ?? local.session,
    userAgent: env.AOC_USER_AGENT ?? local.userAgent,
  };
  if (!credentials.session || !credentials.userAgent) {
    throw new Error('Missing AoC credentials. Run npm run aoc -- setup or set AOC_SESSION and AOC_USER_AGENT.');
  }
  validateCredentials(credentials);
  return credentials;
}

export async function saveCredentials(root, credentials) {
  validateCredentials(credentials);
  const file = credentialsPath(root);
  await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  const temporary = `${file}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, `${JSON.stringify({ session: credentials.session, userAgent: credentials.userAgent }, null, 2)}\n`, { flag: 'wx', mode: 0o600 });
    await rename(temporary, file);
  } catch {
    throw new Error('Cannot save .aoc/credentials.json. Check local file permissions.');
  } finally {
    await rm(temporary, { force: true });
  }
}
