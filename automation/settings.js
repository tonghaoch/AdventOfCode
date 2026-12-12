// Project defaults only; do not modify the user's global Pi configuration.
const VALID_THINKING_LEVELS = new Set(['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max']);

function readSetting(env, name, fallback) {
  const value = env[name];
  if (value === undefined || !String(value).trim()) return fallback;
  return String(value).trim();
}

function readThinkingSetting(env, name, fallback) {
  const value = readSetting(env, name, fallback);
  if (!VALID_THINKING_LEVELS.has(value)) {
    throw new Error(`Invalid ${name} value "${value}". Expected one of: ${[...VALID_THINKING_LEVELS].join(', ')}.`);
  }
  return value;
}

export function resolvePiSettings(env = process.env) {
  return {
    provider: readSetting(env, 'PI_AOC_PROVIDER', 'github-copilot'),
    model: readSetting(env, 'PI_AOC_MODEL', 'gpt-6.2-astra'),
    thinking: readThinkingSetting(env, 'PI_AOC_THINKING', 'medium'),
    part2Thinking: readThinkingSetting(env, 'PI_AOC_PART2_THINKING', 'high'),
  };
}

const resolved = resolvePiSettings();
export const DEFAULT_PROVIDER = resolved.provider;
export const DEFAULT_MODEL = resolved.model;
export const DEFAULT_THINKING = resolved.thinking;
export const PART2_THINKING = resolved.part2Thinking;
export function thinkingForTask(task, settings = resolved) {
  if (task?.mode === 'finalize') return settings.thinking;
  return Number(task?.part) === 2 ? settings.part2Thinking : settings.thinking;
}
// App-side courtesy interval, not a claim about the website's minimum limit.
export const AOC_REQUEST_INTERVAL_MS = 2000;
// Fixed Pi agent-level retry delay; independent of AoC request pacing.
export const SDK_RETRY_DELAY_MS = 2000;
