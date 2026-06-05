(function initContentExtractor(root) {
  function createCollector(baseUrl, enabledExtensions) {
    const seenRaw = new Set();
    const seenUrl = new Set();
    const results = [];
    let rawCount = 0;
    let limited = false;

    function add(rawUrl, source, detectionExtension, baseUrlOverride) {
      if (limited || !rawUrl) return;
      rawCount += 1;
      if (rawCount > root.FDH.RAW_CANDIDATE_LIMIT) {
        limited = true;
        return;
      }
      const rawKey = `${source}:${rawUrl}`;
      if (seenRaw.has(rawKey)) return;
      seenRaw.add(rawKey);
      const url = root.FDH.normalizeUrl(rawUrl, baseUrlOverride || baseUrl);
      if (!url || seenUrl.has(url)) return;
      const extension = detectionExtension || root.FDH.matchFileUrl(url, enabledExtensions);
      if (!extension) return;
      seenUrl.add(url);
      results.push({ url, source, extension });
    }

    return { add, results, get limited() { return limited; } };
  }

  function walkDocuments(documentRef, callback) {
    callback(documentRef);
    for (const iframe of Array.from(documentRef.querySelectorAll("iframe"))) {
      try {
        if (iframe.contentDocument) walkDocuments(iframe.contentDocument, callback);
      } catch {}
    }
  }

  function scanTextUrls(text, collector, source) {
    const matches = String(text || "").match(/https?:\/\/[^\s"'<>]+/gi) || [];
    matches.forEach((url) => collector.add(url, source));
  }

  function sameOriginChildDirectoryUrl(rawUrl, baseUrl, currentUrl) {
    const normalized = root.FDH.normalizeUrl(rawUrl, baseUrl);
    if (!normalized) return null;
    try {
      const child = new URL(normalized);
      const current = new URL(currentUrl);
      if (child.origin !== current.origin) return null;
      if (!child.pathname.endsWith("/")) return null;
      if (child.pathname === current.pathname) return null;
      if (!child.pathname.startsWith(current.pathname)) return null;
      return child.href;
    } catch {
      return null;
    }
  }

  async function scanOneLevelDirectoryPage(directoryUrl, collector) {
    try {
      const response = await fetch(directoryUrl, { credentials: "include", redirect: "error" });
      if (!response.ok) return;
      const html = await response.text();
      const doc = new DOMParser().parseFromString(html, "text/html");
      doc.querySelectorAll("a[href]").forEach((anchor) => {
        collector.add(anchor.getAttribute("href"), "one-level-href", null, directoryUrl);
      });
    } catch {}
  }

  async function extractFromDocument(sourceOptions, settings) {
    const enabledExtensions = root.FDH.getEnabledExtensions(settings, root.FDH.EXTENSION_CATEGORIES);
    const collector = createCollector(document.baseURI, enabledExtensions);
    const directoryUrls = [];
    const seenDirectories = new Set();

    walkDocuments(document, (doc) => {
      doc.querySelectorAll("a[href]").forEach((anchor) => {
        const href = anchor.getAttribute("href");
        collector.add(href, "href");
        if (sourceOptions.oneLevelDirectoryPages) {
          const directoryUrl = sameOriginChildDirectoryUrl(href, doc.baseURI, location.href);
          if (directoryUrl && !seenDirectories.has(directoryUrl)) {
            seenDirectories.add(directoryUrl);
            directoryUrls.push(directoryUrl);
          }
        }
        if (sourceOptions.hrefDownloadAttribute && anchor.hasAttribute("download")) {
          const normalized = root.FDH.normalizeUrl(href, doc.baseURI);
          if (!normalized || root.FDH.matchFileUrl(normalized, enabledExtensions)) return;
          const downloadName = anchor.getAttribute("download") || "";
          const extension = root.FDH.pathEndsWithExtension(downloadName, enabledExtensions);
          if (extension) collector.add(href, "href-download-attribute", extension);
        }
      });

      if (sourceOptions.src) {
        doc.querySelectorAll("[src]").forEach((node) => collector.add(node.getAttribute("src"), "src"));
      }
      if (sourceOptions.srcset) {
        doc.querySelectorAll("[srcset]").forEach((node) => {
          root.FDH.parseSrcset(node.getAttribute("srcset")).forEach((url) => collector.add(url, "srcset"));
        });
      }
      if (sourceOptions.mediaSource) {
        doc.querySelectorAll("audio source[src], video source[src]").forEach((node) => collector.add(node.getAttribute("src"), "media-source"));
      }
      if (sourceOptions.dataAttributes) {
        doc.querySelectorAll("*").forEach((node) => {
          for (const attr of Array.from(node.attributes || [])) {
            if (attr.name.startsWith("data-")) collector.add(attr.value, "data-attribute");
          }
        });
      }
      if (sourceOptions.inlineText) scanTextUrls(doc.body?.innerText || doc.body?.textContent || "", collector, "inline-text");
      if (sourceOptions.htmlScan) scanTextUrls(doc.documentElement?.outerHTML || "", collector, "html-scan");
    });

    for (const directoryUrl of directoryUrls) {
      if (collector.limited) break;
      await scanOneLevelDirectoryPage(directoryUrl, collector);
    }

    return { results: collector.results, limited: collector.limited, pageUrl: location.href, hostname: location.hostname };
  }

  const api = { extractFromDocument };
  root.FDH = Object.assign(root.FDH || {}, api);
  if (typeof module !== "undefined") module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
