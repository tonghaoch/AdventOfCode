// Deterministic IPC transport fixture. Never imports the SDK or calls a provider.
import { DEFAULT_MODEL, DEFAULT_PROVIDER, DEFAULT_THINKING } from '../../settings.js';
const meta = { provider: DEFAULT_PROVIDER, model: DEFAULT_MODEL, thinking: DEFAULT_THINKING };
process.on('disconnect', () => process.exit(0));
process.on('message', ({ type, id, task }) => {
  if (type !== 'solve') return;
  if (task.action === 'crash') return process.exit(2);
  if (task.action === 'hang') return;
  if (task.action === 'error') return process.send({ type: 'error', id, error: 'Synthetic task failure' });
  if (task.action === 'malformed') return process.send({ type: 'result', id, result: {} });
  process.send({ type: 'event', id, stage: 'model_request_started', at: Date.now() });
  process.send({ type: 'event', id, stage: 'first_stream_event', at: Date.now() });
  process.send({ type: 'result', id, result: {
    solution: `export const solve = () => ${Number(task.part)};`, tests: '// Fixture tests',
    explanation: `# Fresh task ${id}`, _meta: { ...meta, requestId: id },
  } });
});
process.send({ type: 'ready', at: Date.now(), ...meta,
  hasAocCredentials: Object.keys(process.env).some(key => /^AOC_/i.test(key)),
});
