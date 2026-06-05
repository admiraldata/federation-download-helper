const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");

global.FDH = {};
Object.assign(global.FDH, require("../../extension/shared/defaults"));
Object.assign(global.FDH, require("../../extension/shared/urlUtils"));
Object.assign(global.FDH, require("../../extension/shared/filters"));
Object.assign(global.FDH, require("../../extension/shared/settingsValidation"));

const defaults = () => global.FDH.mergeSettings();

test("normalizes http URLs, resolves base URI, removes fragments, and preserves queries", () => {
  assert.equal(
    global.FDH.normalizeUrl("../media/video.mp4?token=ABC#frag", "https://example.com/base/page/"),
    "https://example.com/base/media/video.mp4?token=ABC"
  );
  assert.equal(global.FDH.normalizeUrl("mailto:test@example.com", "https://example.com"), null);
  assert.equal(global.FDH.normalizeUrl("file:///tmp/a.mp4", "https://example.com"), null);
});

test("matches extensions only at clean path endings with longest compound extension first", () => {
  const extensions = ["gz", "tar.gz", "mp4"].sort((a, b) => b.length - a.length);
  assert.equal(global.FDH.matchFileUrl("https://example.com/archive.tar.gz?x=1", extensions), "tar.gz");
  assert.equal(global.FDH.matchFileUrl("https://example.com/MOVIE.MP4", extensions), "mp4");
  assert.equal(global.FDH.matchFileUrl("https://example.com/download?file=movie.mp4", extensions), null);
  assert.equal(global.FDH.matchFileUrl("https://example.com/movie.mp4/", extensions), null);
  assert.equal(global.FDH.matchFileUrl("https://example.com/movie.mp4;download=true", extensions), null);
});

test("validates and normalizes custom extensions strictly", () => {
  assert.deepEqual(global.FDH.validateCustomExtensions(".TAR.GZ, min.js, css_map, c++, my-ext, min.js"), {
    ok: true,
    extensions: ["tar.gz", "min.js", "css_map", "c++", "my-ext"]
  });
  for (const value of ["", "...", "bad ext", "bad/ext", "*.mp4", "file.mp4?x=1", "https://x/file.mp4"]) {
    assert.equal(global.FDH.validateCustomExtensions([value]).ok, false, value);
  }
});

test("computes active extensions from enabled categories and individual disables", () => {
  const settings = defaults();
  assert.equal(global.FDH.getEnabledExtensions(settings, global.FDH.EXTENSION_CATEGORIES).includes("mp4"), true);
  assert.equal(global.FDH.getEnabledExtensions(settings, global.FDH.EXTENSION_CATEGORIES).includes("js"), false);
  settings.extensions.enabledCategories = ["video"];
  settings.extensions.disabledBuiltIns = ["video:mp4"];
  settings.extensions.customEnabled = true;
  settings.extensions.custom = ["tar.gz"];
  assert.deepEqual(global.FDH.getEnabledExtensions(settings, global.FDH.EXTENSION_CATEGORIES), ["tar.gz", "webm", "avi", "m4v", "mkv", "mov"]);
});

test("filters include, exclude, match modes, and match targets", () => {
  const rows = [
    { url: "https://cdn.example.com/a/poster-1080.mp4?token=ABC", source: "href", extension: "mp4" },
    { url: "https://cdn.example.com/a/thumb.jpg", source: "href", extension: "jpg" },
    { url: "https://files.example.org/docs/readme.pdf", source: "href", extension: "pdf" }
  ];
  assert.deepEqual(global.FDH.filterResults(rows, { includeTerms: "", excludeTerms: "", matchTarget: "fullUrl", matchMode: "any" }).matching, rows);
  assert.deepEqual(
    global.FDH.filterResults(rows, { includeTerms: "poster, readme", excludeTerms: "token=abc", matchTarget: "fullUrl", matchMode: "any" }).matching.map((r) => r.url),
    ["https://files.example.org/docs/readme.pdf"]
  );
  assert.deepEqual(
    global.FDH.filterResults(rows, { includeTerms: "poster,1080", excludeTerms: "", matchTarget: "filename", matchMode: "all" }).matching.map((r) => r.extension),
    ["mp4"]
  );
  assert.deepEqual(
    global.FDH.filterResults(rows, { includeTerms: "jpg", excludeTerms: "", matchTarget: "extension", matchMode: "any" }).matching.map((r) => r.extension),
    ["jpg"]
  );
});

test("deduplicates by normalized URL order and caps output after filtering", () => {
  const rows = [
    { url: "https://example.com/a.mp4", source: "href", extension: "mp4" },
    { url: "https://example.com/a.mp4", source: "src", extension: "mp4" },
    { url: "https://example.com/b.mp4", source: "href", extension: "mp4" }
  ];
  assert.deepEqual(global.FDH.uniqueByUrl(rows).map((r) => r.url), ["https://example.com/a.mp4", "https://example.com/b.mp4"]);
  const many = Array.from({ length: 1005 }, (_, i) => ({ url: `https://example.com/${i}.mp4`, source: "href", extension: "mp4" }));
  const filtered = global.FDH.filterResults(many, {});
  assert.equal(filtered.matching.length, 1005);
  assert.equal(filtered.output.length, 1000);
  assert.equal(filtered.capped, true);
});

test("validates imports atomically and rejects unsupported schemas or no active extensions", () => {
  const settings = defaults();
  const exported = global.FDH.exportSettings(settings);
  assert.equal(global.FDH.validateImportedSettings(exported).ok, true);
  assert.equal(global.FDH.validateImportedSettings("{bad").ok, false);
  assert.equal(global.FDH.validateImportedSettings({ schemaVersion: 2, settings }).ok, false);
  const none = defaults();
  none.extensions.enabledCategories = [];
  none.extensions.customEnabled = false;
  none.extensions.custom = [];
  assert.equal(global.FDH.validateImportedSettings({ schemaVersion: 1, settings: none }).ok, false);
});

test("extractor respects document base URI, advanced sources, hidden links, and same-origin iframe", async () => {
  const dom = new JSDOM(`<!doctype html>
    <base href="https://cdn.example.com/assets/">
    <a href="video.mp4#part">Video</a>
    <a href="/download/123" download="report.pdf">Report</a>
    <img src="image.JPG">
    <img srcset="small.webp 1x, large.webp 2x">
    <div data-file="data.csv"></div>
    <p>Inline https://cdn.example.com/text/audio.mp3</p>
    <iframe srcdoc="<a href='inside.png'>Inside</a>"></iframe>`, { url: "https://example.com/page/index.html" });
  global.window = dom.window;
  global.document = dom.window.document;
  global.location = dom.window.location;
  Object.assign(global.FDH, require("../../extension/contentExtractor"));
  const settings = defaults();
  settings.sources = {
    src: true,
    srcset: true,
    mediaSource: false,
    inlineText: true,
    dataAttributes: true,
    htmlScan: false,
    hrefDownloadAttribute: true
  };
  const result = await global.FDH.extractFromDocument(settings.sources, settings);
  assert.deepEqual(result.results.map((row) => [row.source, row.url]), [
    ["href", "https://cdn.example.com/assets/video.mp4"],
    ["href-download-attribute", "https://cdn.example.com/download/123"],
    ["src", "https://cdn.example.com/assets/image.JPG"],
    ["srcset", "https://cdn.example.com/assets/small.webp"],
    ["srcset", "https://cdn.example.com/assets/large.webp"],
    ["data-attribute", "https://cdn.example.com/assets/data.csv"],
    ["inline-text", "https://cdn.example.com/text/audio.mp3"]
  ]);
});

test("extractor can fetch same-origin child directory pages one level deep", async () => {
  const dom = new JSDOM(`<!doctype html>
    <a href="/">Go up</a>
    <a href="Movie%20A/">Movie A</a>
    <a href="Movie%20B/">Movie B</a>
    <a href="https://other.example.com/Movie%20C/">Other origin</a>`, { url: "https://seed.example.com/unused/" });
  global.window = dom.window;
  global.document = dom.window.document;
  global.location = dom.window.location;
  global.DOMParser = dom.window.DOMParser;
  global.fetch = async (url) => ({
    ok: true,
    text: async () => url.endsWith("Movie%20A/")
      ? `<a href="movie-a.mp4#frag">Video</a><a href="notes.txt?token=ABC">Notes</a>`
      : `<a href="movie-b.mkv">Video</a><a href="Subdir/">Nested directory</a>`
  });
  Object.assign(global.FDH, require("../../extension/contentExtractor"));
  const settings = defaults();
  settings.sources = {
    src: false,
    srcset: false,
    mediaSource: false,
    inlineText: false,
    dataAttributes: false,
    htmlScan: false,
    hrefDownloadAttribute: false,
    oneLevelDirectoryPages: true
  };

  const result = await global.FDH.extractFromDocument(settings.sources, settings);

  assert.deepEqual(result.results.map((row) => [row.source, row.url]), [
    ["one-level-href", "https://seed.example.com/unused/Movie%20A/movie-a.mp4"],
    ["one-level-href", "https://seed.example.com/unused/Movie%20A/notes.txt?token=ABC"],
    ["one-level-href", "https://seed.example.com/unused/Movie%20B/movie-b.mkv"]
  ]);
});
