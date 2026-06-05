(function initUrlUtils(root) {
  function normalizeUrl(rawUrl, baseUrl) {
    if (!rawUrl || typeof rawUrl !== "string") return null;
    try {
      const parsed = new URL(rawUrl.trim(), baseUrl);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
      parsed.hash = "";
      return parsed.href;
    } catch {
      return null;
    }
  }

  function parseSrcset(value) {
    if (!value || typeof value !== "string") return [];
    return value.split(",").map((part) => part.trim().split(/\s+/)[0]).filter(Boolean);
  }

  function splitExtensionList(input) {
    if (Array.isArray(input)) return input;
    return String(input || "").split(",").map((item) => item.trim()).filter(Boolean);
  }

  function normalizeExtension(rawExtension) {
    const value = String(rawExtension || "").trim().toLowerCase().replace(/^\./, "");
    if (!value || /^\.+$/.test(value)) return null;
    if (!/^[a-z0-9._+-]+$/.test(value)) return null;
    return value;
  }

  function validateCustomExtensions(input) {
    const normalized = [];
    const seen = new Set();
    for (const item of splitExtensionList(input)) {
      const extension = normalizeExtension(item);
      if (!extension) return { ok: false, error: `Invalid extension: ${item}` };
      if (item.includes("/") || item.includes("\\") || item.includes("*") || item.includes("?") || /^https?:/i.test(item) || /\s/.test(item)) {
        return { ok: false, error: `Invalid extension: ${item}` };
      }
      if (!seen.has(extension)) {
        seen.add(extension);
        normalized.push(extension);
      }
    }
    return { ok: true, extensions: normalized };
  }

  function getEnabledExtensions(settings, categories) {
    const extensionSettings = settings.extensions || {};
    const enabledCategories = new Set(extensionSettings.enabledCategories || []);
    const disabledBuiltIns = new Set(extensionSettings.disabledBuiltIns || []);
    const values = [];
    Object.entries(categories).forEach(([categoryKey, category]) => {
      if (!enabledCategories.has(categoryKey)) return;
      category.extensions.forEach((extension) => {
        const token = `${categoryKey}:${extension}`;
        if (!disabledBuiltIns.has(token)) values.push(extension);
      });
    });
    if (extensionSettings.customEnabled) values.push(...(extensionSettings.custom || []));
    return [...new Set(values.map(normalizeExtension).filter(Boolean))].sort((a, b) => b.length - a.length || a.localeCompare(b));
  }

  function pathEndsWithExtension(pathname, enabledExtensions) {
    const path = String(pathname || "").toLowerCase();
    for (const extension of enabledExtensions) {
      const suffix = `.${extension.toLowerCase()}`;
      if (path.endsWith(suffix)) return extension;
    }
    return null;
  }

  function matchFileUrl(url, enabledExtensions) {
    try {
      const parsed = new URL(url);
      return pathEndsWithExtension(parsed.pathname, enabledExtensions);
    } catch {
      return null;
    }
  }

  function fileNameFromUrl(url) {
    try {
      const parsed = new URL(url);
      return decodeURIComponent(parsed.pathname.split("/").filter(Boolean).pop() || "");
    } catch {
      return "";
    }
  }

  function sanitizeDownloadHost(hostname) {
    return String(hostname || "page")
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, "-")
      .replace(/\.+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80) || "page";
  }

  function timestampForFilename(date = new Date()) {
    const pad = (number) => String(number).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}`;
  }

  function filenameForUrlList(pageUrl, date = new Date()) {
    let hostname = "page";
    try {
      hostname = new URL(pageUrl).hostname;
    } catch {}
    return `${sanitizeDownloadHost(hostname)}-file-urls-${timestampForFilename(date)}.txt`;
  }

  const api = {
    normalizeUrl,
    parseSrcset,
    normalizeExtension,
    validateCustomExtensions,
    getEnabledExtensions,
    pathEndsWithExtension,
    matchFileUrl,
    fileNameFromUrl,
    sanitizeDownloadHost,
    timestampForFilename,
    filenameForUrlList
  };
  root.FDH = Object.assign(root.FDH || {}, api);
  if (typeof module !== "undefined") module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
