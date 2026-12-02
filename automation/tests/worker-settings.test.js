import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { configureWorkerSettings } from '../worker-settings.js';
import { SDK_RETRY_DELAY_MS } from '../settings.js';

// Exercise the actual pinned SDK policy, without credentials or provider requests.
test('SDK agent retries use a fixed two-second delay instead of exponential backoff', async () => {
  const { SettingsManager } = await import('@earendil-works/pi-coding-agent');
  const { retryDelayMs } = await import('@earendil-works/pi-ai');
  const settings = configureWorkerSettings(SettingsManager.inMemory());
  const retry = settings.getRetrySettings();
  assert.equal(SDK_RETRY_DELAY_MS, 2000);
  assert.equal(retry.enabled, true);
  assert.equal(retry.maxRetries, 3);
  assert.deepEqual([1, 2, 3, 10, 1000].map(attempt => retryDelayMs(retry, attempt)), [2000, 2000, 2000, 2000, 2000]);
  assert.equal(settings.getCacheWarmingMode(), 'off');
});
test('fixed delay does not modify user settings, retry count, enablement, provider policy or timeouts', async () => {
  const { SettingsManager } = await import('@earendil-works/pi-coding-agent');
  const settings = SettingsManager.inMemory({
    cacheWarming: 'idle', httpIdleTimeoutMs: 123456,
    retry: { enabled: false, maxRetries: 7, baseDelayMs: 7000, maxAgentDelayMs: 120000,
      provider: { maxRetries: 2, timeoutMs: 45000, maxRetryDelayMs: 90000 } },
  });
  const global = structuredClone(settings.getGlobalSettings());
  const project = structuredClone(settings.getProjectSettings());
  const provider = settings.getProviderRetrySettings();
  settings.setCacheWarmingMode = () => assert.fail('Must not persist settings');
  settings.setRetryEnabled = () => assert.fail('Must not persist settings');
  configureWorkerSettings(settings);
  assert.deepEqual(settings.getRetrySettings(), { enabled: false, maxRetries: 7, baseDelayMs: 2000, maxAgentDelayMs: 2000 });
  assert.deepEqual(settings.getProviderRetrySettings(), provider);
  assert.equal(settings.getHttpIdleTimeoutMs(), 123456);
  assert.deepEqual(settings.getGlobalSettings(), global);
  assert.deepEqual(settings.getProjectSettings(), project);
});
test('production worker applies the project policy when creating each session', async () => {
  const source = await readFile(new URL('../pi-worker.js', import.meta.url), 'utf8');
  assert.match(source, /configureWorkerSettings\(SettingsManager\.create\(process\.cwd\(\)\)\)/);
});
