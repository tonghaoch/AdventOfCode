// The pinned SDK reads cache warming from globalSettings, not applyOverrides().
// Override only this manager instance's getter; never persist or alter user settings.
export function disableCacheWarming(settingsManager) {
  settingsManager.getCacheWarmingMode = () => 'off';
  return settingsManager;
}
