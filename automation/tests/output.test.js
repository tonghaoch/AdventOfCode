import test from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import { stripVTControlCharacters } from 'node:util';
import { spawnSync } from 'node:child_process';
import { readFile, readdir } from 'node:fs/promises';
import { createOutput } from '../output.js';

function capture(isTTY = false, columns = 80) {
  const stream = new PassThrough();
  stream.isTTY = isTTY; stream.columns = columns;
  let text = '';
  stream.on('data', chunk => { text += chunk; });
  return { stream, text: () => text };
}
function fixture({ tty = false, env = {}, columns = 80, errorTTY = tty } = {}) {
  const out = capture(tty, columns), err = capture(errorTTY, columns);
  return { out, err, ui: createOutput({ stdout: out.stream, stderr: err.stream, env }) };
}

test('status labels and all presentation primitives remain readable without color', () => {
  const { out, err, ui } = fixture();
  ui.title('AoC / Setup'); ui.section('1/4 Session'); ui.detail('Cookie input is hidden.');
  ui.note('No login check yet.'); ui.field('Git scope', 'Local only');
  ui.info('Information'); ui.run('Running'); ui.success('Saved');
  ui.warn('Warning'); ui.error('Failure'); ui.timing('stage at 2024-01-01T00:00:00Z');
  assert.match(out.text(), /AoC \/ Setup/);
  for (const label of ['INFO', 'RUN', 'OK', 'TIMING']) assert.ok(out.text().includes(`[${label}]`));
  assert.match(err.text(), /\[WARN\].*Warning/);
  assert.match(err.text(), /\[ERROR\].*Failure/);
  assert.ok(!out.text().includes('Failure'));
  assert.ok(!/[\x1b]/.test(out.text() + err.text()));
  assert.equal(ui.prompt('Cookie: '), '  ? Cookie: ');
});

test('colors are enabled only for each interactive stream', () => {
  const { ui, out, err } = fixture({ tty: true, errorTTY: false });
  ui.success('Done'); ui.error('Failed');
  assert.match(out.text(), /\x1b\[32m/);
  assert.ok(!err.text().includes('\x1b'));
  assert.match(stripVTControlCharacters(out.text()), /\[OK\].*Done/);
  assert.ok(ui.prompt('Name: ').includes('\x1b'));
});

test('NO_COLOR and TERM=dumb disable color and FORCE_COLOR cannot color a pipe', () => {
  for (const env of [{ NO_COLOR: '' }, { NO_COLOR: '1', FORCE_COLOR: '3' }, { TERM: 'dumb' }]) {
    const { ui, out, err } = fixture({ tty: true, env });
    ui.title('Setup'); ui.warn('Careful'); ui.error('Failure');
    assert.ok(!/[\x1b]/.test(out.text() + err.text() + ui.prompt('Name: ')));
  }
  const { ui, out } = fixture({ env: { FORCE_COLOR: '3' } });
  ui.success('Done'); assert.ok(!out.text().includes('\x1b'));
});

test('terminal wrapping uses hanging indents and never truncates long paths', () => {
  const { ui, out } = fixture({ tty: true, columns: 48, env: { NO_COLOR: '' } });
  const words = 'one two three four five six seven eight nine ten eleven twelve';
  ui.info(words);
  const lines = out.text().trimEnd().split('\n');
  assert.ok(lines.length > 1);
  assert.ok(lines.every(line => line.length <= 48));
  assert.ok(lines.slice(1).every(line => line.startsWith('           ')));
  assert.equal(lines.join(' ').replace('[INFO]', '').replace(/\s+/g, ' ').trim(), words);
  const file = '/very-long-path/' + 'x'.repeat(100);
  ui.field('Cache', file);
  assert.ok(out.text().includes(file));
});

test('JSON remains byte-identical and parseable even on a colored terminal', () => {
  const { ui, out, err } = fixture({ tty: true });
  const report = { status: 'ok', nested: { message: 'keep  spaces\nand lines', escape: '\x1b' } };
  ui.json(report);
  assert.equal(out.text(), JSON.stringify(report, null, 2) + '\n');
  assert.deepEqual(JSON.parse(out.text()), report);
  assert.equal(err.text(), '');
});

test('untrusted human-readable text cannot inject terminal control sequences', () => {
  const { ui, out, err } = fixture();
  ui.info('\x1b[31mred\x1b[0m\x1b[2J\r\x07');
  ui.error('\x1b]0;changed-title\x07error');
  assert.ok(!/[\x1b\r\x07]/.test(out.text() + err.text()));
  assert.match(out.text(), /red/);
  assert.ok(!err.text().includes('changed-title'));
});

test('injected log sinks keep timing and setup diagnostics testable', () => {
  const lines = [], ui = createOutput({ log: line => lines.push(line), env: { NO_COLOR: '' } });
  ui.warn('invalid input'); ui.info('retry'); ui.timing('worker_ready');
  assert.match(lines.join('\n'), /\[WARN\].*invalid input/);
  assert.match(lines.join('\n'), /\[TIMING\].*worker_ready/);
});

test('help and invalid command paths use formatted output without credentials or networking', () => {
  const help = spawnSync(process.execPath, ['automation/cli.js', '--help'], { encoding: 'utf8' });
  assert.equal(help.status, 0);
  for (const section of ['Commands', 'Configuration', 'Options', 'Safety and diagnostics']) assert.ok(help.stdout.includes(section));
  assert.match(help.stdout, /--attempts N\s+Maximum/);
  assert.equal(help.stderr, '');
  const bad = spawnSync(process.execPath, ['automation/cli.js', 'unknown'], { encoding: 'utf8' });
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /\[ERROR\].*Expected command/);
  assert.equal(bad.stdout, '');
});

test('doctor stdout is pure JSON while authenticated progress stays on stderr', () => {
  const html = '<span class="user">Fixture</span><main><article class="day-desc">Synthetic fixture</article></main>';
  const preload = `globalThis.fetch = async (url, options) => {
    if (new URL(url).pathname !== '/2024/day/1' || options.method !== 'GET') throw new Error('Unexpected request');
    return new Response(${JSON.stringify(html)});
  };`;
  const result = spawnSync(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(preload)}`,
    'automation/cli.js', 'doctor', '--year', '2024', '--day', '1'], {
    encoding: 'utf8', env: { ...process.env, AOC_SESSION: 'SyntheticOutputTestCookie', AOC_USER_AGENT: 'test@example.com' },
  });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).authenticatedGet, 'ok');
  assert.match(result.stderr, /\[RUN\]/);
  assert.match(result.stderr, /\[OK\].*Authenticated GET completed/);
  assert.ok(!(result.stdout + result.stderr).includes('SyntheticOutputTestCookie'));
  assert.ok(!(result.stdout + result.stderr).includes('Synthetic fixture'));
});

test('static preview exercises every status without side effects or secrets', () => {
  const result = spawnSync(process.execPath, ['automation/preview-output.js'], { encoding: 'utf8' });
  assert.equal(result.status, 0);
  const text = result.stdout + result.stderr;
  for (const label of ['INFO', 'RUN', 'OK', 'WARN', 'ERROR', 'TIMING']) assert.ok(text.includes(`[${label}]`));
  for (const scene of ['Setup', 'Solve', 'Rebuild', 'Release waiting', 'final star', 'Doctor']) assert.ok(text.includes(scene));
  assert.ok(!text.includes('\x1b'));
});

test('automation human logs use the shared formatter while worker protocols remain raw', async () => {
  for (const rel of ['../', '../experiments/']) {
    const files = (await readdir(new URL(rel, import.meta.url))).filter(file => file.endsWith('.js'));
    for (const file of files) {
      const source = await readFile(new URL(`${rel}${file}`, import.meta.url), 'utf8');
      assert.ok(!/console\.(log|warn|error)\s*\(/.test(source), `${rel}${file} bypasses the formatter`);
    }
  }
  const worker = await readFile(new URL('../pi-worker.js', import.meta.url), 'utf8');
  const evaluation = await readFile(new URL('../experiments/evaluation-worker.js', import.meta.url), 'utf8');
  assert.match(worker, /process\.stdout\.write\(JSON\.stringify/);
  assert.match(evaluation, /process\.stdout\.write\(JSON\.stringify/);
});
