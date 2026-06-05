(function initStorage(root) {
  const STORAGE_KEY = "federationDownloadHelperSettings";

  async function getSettings() {
    if (!root.chrome?.storage?.local) return root.FDH.mergeSettings();
    const data = await root.chrome.storage.local.get(STORAGE_KEY);
    return root.FDH.mergeSettings(data[STORAGE_KEY]);
  }

  async function saveSettings(settings) {
    const sanitized = root.FDH.sanitizeSettings(settings);
    if (!root.FDH.hasActiveExtension(sanitized)) throw new Error("Enable at least one extension.");
    if (root.chrome?.storage?.local) await root.chrome.storage.local.set({ [STORAGE_KEY]: { schemaVersion: 1, settings: sanitized } });
    return sanitized;
  }

  async function resetSettings() {
    const settings = root.FDH.mergeSettings();
    if (root.chrome?.storage?.local) await root.chrome.storage.local.set({ [STORAGE_KEY]: { schemaVersion: 1, settings } });
    return settings;
  }

  const api = { STORAGE_KEY, getSettings, saveSettings, resetSettings };
  root.FDH = Object.assign(root.FDH || {}, api);
  if (typeof module !== "undefined") module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
