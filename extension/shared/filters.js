(function initFilters(root) {
  const OUTPUT_LIMIT = root.FDH?.OUTPUT_LIMIT || 1000;

  function parseTerms(input) {
    return String(input || "").split(",").map((term) => term.trim().toLowerCase()).filter(Boolean);
  }

  function getTargetValue(url, target, extension) {
    try {
      const parsed = new URL(url);
      if (target === "filename") return (root.FDH?.fileNameFromUrl?.(url) || parsed.pathname.split("/").pop() || "").toLowerCase();
      if (target === "domain") return parsed.hostname.toLowerCase();
      if (target === "path") return parsed.pathname.toLowerCase();
      if (target === "extension") return String(extension || "").toLowerCase();
      return parsed.href.toLowerCase();
    } catch {
      return String(url || "").toLowerCase();
    }
  }

  function termsMatch(value, terms, mode) {
    if (!terms.length) return false;
    if (mode === "all") return terms.every((term) => value.includes(term));
    return terms.some((term) => value.includes(term));
  }

  function filterResults(results, filters) {
    const includeTerms = parseTerms(filters.includeTerms);
    const excludeTerms = parseTerms(filters.excludeTerms);
    const mode = filters.matchMode === "all" ? "all" : "any";
    const target = filters.matchTarget || "fullUrl";
    const matching = [];

    for (const result of results) {
      const value = getTargetValue(result.url, target, result.extension);
      const included = includeTerms.length === 0 || termsMatch(value, includeTerms, mode);
      if (!included) continue;
      const excluded = excludeTerms.length > 0 && termsMatch(value, excludeTerms, mode);
      if (!excluded) matching.push(result);
    }

    return {
      matching,
      output: matching.slice(0, OUTPUT_LIMIT),
      capped: matching.length > OUTPUT_LIMIT
    };
  }

  function uniqueByUrl(items) {
    const seen = new Set();
    const out = [];
    for (const item of items) {
      if (!item.url || seen.has(item.url)) continue;
      seen.add(item.url);
      out.push(item);
    }
    return out;
  }

  const api = { parseTerms, getTargetValue, termsMatch, filterResults, uniqueByUrl };
  root.FDH = Object.assign(root.FDH || {}, api);
  if (typeof module !== "undefined") module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
