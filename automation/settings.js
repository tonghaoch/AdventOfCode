// Project defaults only; do not modify the user's global Pi configuration.
export const DEFAULT_PROVIDER = 'github-copilot';
export const DEFAULT_MODEL = 'gpt-6.2-astra';
export const DEFAULT_THINKING = 'medium';
export const PART2_THINKING = 'high';
export function thinkingForTask(task) {
  if (task?.mode === 'finalize') return DEFAULT_THINKING;
  return Number(task?.part) === 2 ? PART2_THINKING : DEFAULT_THINKING;
}
// App-side courtesy interval, not a claim about the website's minimum limit.
export const AOC_REQUEST_INTERVAL_MS = 2000;
// Fixed Pi agent-level retry delay; independent of AoC request pacing.
export const SDK_RETRY_DELAY_MS = 2000;
