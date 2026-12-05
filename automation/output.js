import { stripVTControlCharacters, styleText } from 'node:util';

// Presentation only. Never pass cookies, answers, prompts, or raw provider output here.
// JSON and worker protocols deliberately bypass all human-readable formatting.
export function createOutput({ stdout = process.stdout, stderr = process.stderr, env = process.env, log, errorLog } = {}) {
  const clean = value => stripVTControlCharacters(String(value)).replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '');
  const color = stream => !!stream.isTTY && env.NO_COLOR === undefined && env.TERM !== 'dumb';
  const paint = (style, value, stream = stdout) => color(stream) ? styleText(style, value, { validateStream: false }) : value;
  function emit(value, stream = stdout) {
    const sink = stream === stderr ? errorLog ?? log : log;
    if (sink) sink(value);
    else stream.write(`${value}\n`);
  }
  function block(value, { prefix = '    ', continuation = prefix, style, stream = stdout } = {}) {
    const width = stream.isTTY ? Math.max(32, Math.min(stream.columns || 100, 100)) : Infinity;
    for (const paragraph of clean(value).split('\n')) {
      let current = '', lead = prefix;
      for (const word of paragraph.split(/\s+/).filter(Boolean)) {
        if (current && stripVTControlCharacters(lead).length + current.length + 1 + word.length > width) {
          emit(lead + (style ? paint(style, current, stream) : current), stream);
          lead = continuation; current = '';
        }
        current += `${current ? ' ' : ''}${word}`;
      }
      emit(lead + (style ? paint(style, current, stream) : current), stream);
    }
  }
  function status(label, text, tint, stream = stdout) {
    block(text, { prefix: `  ${paint(tint, `[${label}]`.padEnd(8), stream)} `, continuation: '           ', stream });
  }
  return {
    title(text) { emit(''); block(text, { prefix: '', style: ['bold', 'cyan'] }); },
    section(text) { emit(''); block(text, { prefix: '  ', style: 'bold' }); },
    detail: text => block(text),
    note: text => block(text, { style: 'dim' }),
    field(key, value, labelWidth = 14) {
      const label = `${clean(key).padEnd(labelWidth)} `;
      block(value, { prefix: `    ${label}`, continuation: ' '.repeat(4 + label.length) });
    },
    info: text => status('INFO', text, 'cyan'),
    run: text => status('RUN', text, 'cyan'),
    success: text => status('OK', text, 'green'),
    warn: text => status('WARN', text, 'yellow', stderr),
    error: text => status('ERROR', text, 'red', stderr),
    timing: text => block(text, { prefix: '  [TIMING] ', continuation: '           ', style: 'dim' }),
    prompt: text => `  ${paint('cyan', '?')} ${paint('bold', clean(text))}`,
    json: value => emit(JSON.stringify(value, null, 2)),
  };
}

export const output = createOutput();
