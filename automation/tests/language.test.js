import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import os from 'node:os';
import { parseArtifacts, saveArtifacts, publish, readPublishedArtifacts, git } from '../runtime.js';

const artifacts = { solution: 'export const solve = () => 1;', tests: '// Original test cases', explanation: '# Algorithm\nCount matching values.' };
const nonEnglish = '\u4e2d\u6587';
async function temp(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'aoc-language-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}
test('artifact parser rejects CJK prose in each committed artifact', () => {
  assert.deepEqual(parseArtifacts(JSON.stringify(artifacts)), artifacts);
  for (const key of Object.keys(artifacts)) assert.throws(() => parseArtifacts(JSON.stringify({ ...artifacts, [key]: nonEnglish })), /English/);
});
test('save and publish independently block stale non-English artifacts', async t => {
  const root = await temp(t), work = path.join(root, 'work');
  await assert.rejects(saveArtifacts(work, { ...artifacts, explanation: nonEnglish }), /English/);
  await saveArtifacts(work, artifacts);
  await writeFile(path.join(work, 'README.md'), nonEnglish);
  await assert.rejects(publish(root, 2025, 1, work, false), /English/);
  await assert.rejects(readFile(path.join(root, '2025/Day01/README.md')), { code: 'ENOENT' });
});
test('published artifact loader preserves reviewed English files', async t => {
  const root = await temp(t);
  assert.equal(await readPublishedArtifacts(root, 2025, 1), null);
  await saveArtifacts(path.join(root, '2025/Day01'), artifacts);
  assert.deepEqual(await readPublishedArtifacts(root, 2025, 1), artifacts);
});
test('both model prompts explicitly require English', async () => {
  for (const name of ['pi-worker.js', 'experiments/evaluation-worker.js']) {
    const text = await readFile(new URL(`../${name}`, import.meta.url), 'utf8');
    assert.match(text, /original English Markdown/);
    assert.match(text, /must be in English/);
    assert.doesNotMatch(text, /original Chinese Markdown/);
  }
});
test('tracked documentation and JavaScript contain no CJK prose', async () => {
  const root = fileURLToPath(new URL('../../', import.meta.url));
  const paths = (await git(root, ['ls-files', '-z'])).split('\0').filter(p => /\.(md|js|json)$/.test(p));
  for (const file of paths) {
    const text = await readFile(path.join(root, file), 'utf8');
    assert.doesNotMatch(text, /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u, file);
  }
});
