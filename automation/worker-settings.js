import { SDK_RETRY_DELAY_MS } from './settings.js';

// The pinned SDK reads cache warming from globalSettings, not applyOverrides().
// Override only this manager instance's getter; never persist or alter user settings.
export function disableCacheWarming(settingsManager) {
  settingsManager.getCacheWarmingMode = () => 'off';
  return settingsManager;
}

export function configureWorkerSettings(settingsManager) {
  disableCacheWarming(settingsManager);
  // The SDK computes min(baseDelayMs * 2^(attempt-1), maxAgentDelayMs).
  // Setting both to the same value gives fixed delays without patching the SDK.
  // Keep enabled/maxRetries, provider policies, and timeouts unchanged.
  settingsManager.applyOverrides({
    retry: { baseDelayMs: SDK_RETRY_DELAY_MS, maxAgentDelayMs: SDK_RETRY_DELAY_MS },
  });
  return settingsManager;
}
