(function initSettingsValidation(root) {
  const defaults = root.FDH?.DEFAULT_SETTINGS;
  const categories = root.FDH?.EXTENSION_CATEGORIES || {};
  const sourceKeys = ["src", "srcset", "mediaSource", "inlineText", "dataAttributes", "htmlScan", "hrefDownloadAttribute", "oneLevelDirectoryPages"];
  const targets = new Set(["fullUrl", "filename", "domain", "path", "extension"]);
  const modes = new Set(["any", "all"]);

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function mergeSettings(partial) {
    const base = clone(defaults);
    const incoming = partial?.settings ? partial.settings : partial || {};
    base.settings.sources = Object.assign(base.settings.sources, incoming.sources || {});
    base.settings.filters = Object.assign(base.settings.filters, incoming.filters || {});
    base.settings.ui = Object.assign(base.settings.ui, incoming.ui || {});
    base.settings.extensions = Object.assign(base.settings.extensions, incoming.extensions || {});
    return sanitizeSettings(base.settings);
  }

  function sanitizeSettings(settings) {
    const next = clone(defaults.settings);
    sourceKeys.forEach((key) => {
      next.sources[key] = Boolean(settings?.sources?.[key]);
    });
    next.filters.includeTerms = String(settings?.filters?.includeTerms || "");
    next.filters.excludeTerms = String(settings?.filters?.excludeTerms || "");
    next.filters.matchTarget = targets.has(settings?.filters?.matchTarget) ? settings.filters.matchTarget : "fullUrl";
    next.filters.matchMode = modes.has(settings?.filters?.matchMode) ? settings.filters.matchMode : "any";
    next.ui.advancedOpen = Boolean(settings?.ui?.advancedOpen);

    const knownCategories = new Set(Object.keys(categories));
    next.extensions.enabledCategories = Array.isArray(settings?.extensions?.enabledCategories)
      ? [...new Set(settings.extensions.enabledCategories.filter((key) => knownCategories.has(key)))]
      : clone(defaults.settings.extensions.enabledCategories);

    const validBuiltIns = new Set();
    Object.entries(categories).forEach(([categoryKey, category]) => {
      category.extensions.forEach((extension) => validBuiltIns.add(`${categoryKey}:${extension}`));
    });
    next.extensions.disabledBuiltIns = Array.isArray(settings?.extensions?.disabledBuiltIns)
      ? [...new Set(settings.extensions.disabledBuiltIns.filter((key) => validBuiltIns.has(key)))]
      : [];
    next.extensions.customEnabled = Boolean(settings?.extensions?.customEnabled);
    const custom = root.FDH.validateCustomExtensions(settings?.extensions?.custom || []);
    next.extensions.custom = custom.ok ? custom.extensions : [];
    return next;
  }

  function hasActiveExtension(settings) {
    return root.FDH.getEnabledExtensions(settings, categories).length > 0;
  }

  function exportSettings(settings) {
    return JSON.stringify({ schemaVersion: 1, settings: sanitizeSettings(settings) }, null, 2);
  }

  function validateImportedSettings(rawText) {
    let parsed;
    try {
      parsed = typeof rawText === "string" ? JSON.parse(rawText) : rawText;
    } catch {
      return { ok: false, error: "Invalid JSON." };
    }
    if (!parsed || parsed.schemaVersion !== 1 || typeof parsed.settings !== "object") {
      return { ok: false, error: "Unsupported settings schema." };
    }
    if (!parsed.settings.sources || !parsed.settings.filters || !parsed.settings.ui || !parsed.settings.extensions) {
      return { ok: false, error: "Settings are missing required sections." };
    }
    const custom = root.FDH.validateCustomExtensions(parsed.settings.extensions.custom || []);
    if (!custom.ok) return { ok: false, error: custom.error };
    const next = sanitizeSettings(parsed.settings);
    if (!hasActiveExtension(next)) return { ok: false, error: "Enable at least one extension." };
    return { ok: true, settings: next };
  }

  const api = { mergeSettings, sanitizeSettings, hasActiveExtension, exportSettings, validateImportedSettings };
  root.FDH = Object.assign(root.FDH || {}, api);
  if (typeof module !== "undefined") module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
