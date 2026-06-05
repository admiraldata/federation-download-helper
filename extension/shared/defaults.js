(function initDefaults(root) {
  const EXTENSION_CATEGORIES = {
    images: { label: "Images", enabledByDefault: true, extensions: ["jpg", "jpeg", "png", "gif", "webp", "svg", "avif", "bmp", "tif", "tiff", "ico"] },
    video: { label: "Video", enabledByDefault: true, extensions: ["mp4", "mov", "webm", "avi", "mkv", "m4v"] },
    audio: { label: "Audio", enabledByDefault: true, extensions: ["mp3", "wav", "flac", "ogg", "m4a", "aac"] },
    documents: { label: "Documents", enabledByDefault: true, extensions: ["pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx", "csv", "txt"] },
    archives: { label: "Archives", enabledByDefault: true, extensions: ["zip", "rar", "7z", "tar", "gz", "tar.gz"] },
    webAssets: { label: "Web assets", enabledByDefault: false, extensions: ["js", "css", "json", "xml", "map", "wasm", "mjs"] }
  };

  const DEFAULT_SETTINGS = Object.freeze({
    schemaVersion: 1,
    settings: {
      sources: {
        src: false,
        srcset: false,
        mediaSource: false,
        inlineText: false,
        dataAttributes: false,
        htmlScan: false,
        hrefDownloadAttribute: false,
        oneLevelDirectoryPages: false
      },
      filters: {
        includeTerms: "",
        excludeTerms: "",
        matchTarget: "fullUrl",
        matchMode: "any"
      },
      ui: {
        advancedOpen: false
      },
      extensions: {
        enabledCategories: ["images", "video", "audio", "documents", "archives"],
        disabledBuiltIns: [],
        customEnabled: false,
        custom: []
      }
    }
  });

  const PREVIEW_LIMIT = 10;
  const OUTPUT_LIMIT = 1000;
  const RAW_CANDIDATE_LIMIT = 20000;

  const api = { EXTENSION_CATEGORIES, DEFAULT_SETTINGS, PREVIEW_LIMIT, OUTPUT_LIMIT, RAW_CANDIDATE_LIMIT };
  root.FDH = Object.assign(root.FDH || {}, api);
  if (typeof module !== "undefined") module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
