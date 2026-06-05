# Codex Prompt: Build `federation-download-helper`

## Repo name

`federation-download-helper`

## Objective

Create a complete browser extension repository named `federation-download-helper`.

The extension display name must be **Federation Download Helper**.

The extension must extract file URLs from the currently active web page in Microsoft Edge, allow filtering, show a small preview, and let the user either copy the resulting URL list or download it as a `.txt` file.

The project must be implemented as a build-free Manifest V3 Chromium extension using plain HTML, CSS, and JavaScript. It should target Microsoft Edge first while avoiding Edge-specific APIs unless required.

Use subagents to execute the work. Split work across focused subagents for architecture, extension implementation, tests, documentation, packaging, and final verification. Coordinate their outputs into one coherent repository.

## Git and delivery requirements

Use this placeholder for the remote repository:

```text
https://github.com/admiraldata/federation-download-helper
```

Instructions:

1. Initialize git if the working directory is not already a git repo.
2. Commit regularly with simple descriptive commit messages.
3. If `<GIT_REMOTE_URL>` has been replaced with a real URL, add it as `origin`.
4. Push only after all tests pass and packaging succeeds.
5. If `<GIT_REMOTE_URL>` is still a placeholder or no remote is configured, do not push. Leave local commits and report that no remote was configured.
6. Do not fabricate a successful push.

## Runtime and tooling

Use the latest stable Node.js version available in the Codex environment. Check it with:

```bash
node --version
```

Add the actual Node.js version used to `README.md`.

Include this in `package.json`:

```json
{
  "engines": {
    "node": ">=20"
  }
}
```

The extension itself must be build-free. Node tooling is allowed only for tests, packaging, and repository scripts.

## Required repository structure

Create a repository with this general structure:

```text
README.md
PRIVACY.md
LICENSE
CONTRIBUTING.md
package.json
extension/
  manifest.json
  popup.html
  popup.css
  popup.js
  options.html
  options.css
  options.js
  help.html
  icons/
    icon16.png
    icon32.png
    icon48.png
    icon128.png
  shared/
    defaults.js
    storage.js
    urlUtils.js
    filters.js
    settingsValidation.js
  contentExtractor.js
scripts/
  package-extension.js
tests/
  unit/
  e2e/
```

Adjust exact filenames if needed, but preserve the separation between extension code, shared pure logic, tests, scripts, and documentation.

## Extension metadata

Manifest V3.

Extension display name:

```text
Federation Download Helper
```

Repo/package name:

```text
federation-download-helper
```

Suggested short name:

```text
Fed Download
```

Description:

```text
Extract file URLs from the active web page, filter them, and copy or download the results as a text file.
```

Permissions:

```json
["activeTab", "scripting", "downloads", "storage"]
```

Do not request broad host permissions such as `<all_urls>` for v1.

## Icon requirements

Generate simple local extension icons in these sizes:

```text
16x16
32x32
48x48
128x128
```

Theme: Star Trek-inspired / Federation-style, but original.

Do not use the official Starfleet delta, Star Trek logo, insignia, typefaces, or copyrighted marks.

Suggested concept: a stylized starburst, orbital arc, and downward arrow into a document/file.

Icons must be local files and referenced by the manifest.

## Core behavior

### Trigger

Extraction is triggered from the toolbar popup.

The extension operates on the currently active tab only.

The user clicks **Extract** to run extraction.

### Injection model

Use `chrome.scripting.executeScript` to inject extraction logic only when the user clicks **Extract**.

Do not use a persistent content script for v1.

### Supported pages

Support normal `http://` and `https://` HTML pages.

Do not support:

- `file://` pages
- `edge://...`
- `chrome://...`
- browser-restricted pages
- extension store pages
- PDF link extraction
- browser PDF viewer extraction

If the page cannot be accessed, show a clear inline popup error such as:

```text
Cannot access this page.
```

### Authenticated pages

The extension should work on pages the user can already view in the active tab.

It must not:

- store credentials
- automate login
- bypass permissions
- access pages in the background

### Local-only requirement

No backend.

No external API calls.

No telemetry.

No analytics.

No crash reporting.

No ads.

No remote fonts, icon libraries, CSS frameworks, CDN assets, or external scripts.

## File URL definition

A file URL is a URL whose URL path ends cleanly with a recognized file extension before any query string or fragment.

Examples that match:

```text
https://example.com/media/video.mp4
https://example.com/media/video.mp4?token=abc
https://example.com/image.JPG
https://example.com/archive.tar.gz
```

Examples that do not match by default:

```text
https://example.com/download?file=video.mp4
https://example.com/download/12345
https://example.com/video.mp4/
https://example.com/video.mp4;download=true
```

Rules:

1. Use `document.baseURI` to resolve relative URLs, so `<base href="...">` is respected.
2. Convert relative URLs to absolute URLs.
3. Include only `http:` and `https:` URLs.
4. Remove URL fragments before deduplication and output.
5. Preserve query strings exactly as part of the normalized absolute URL.
6. Keep URLs encoded as normalized by the browser URL parser.
7. File extension matching is case-insensitive.
8. Include/exclude text filtering is case-insensitive.
9. Scheme and hostname may be normalized by the browser URL parser.
10. Preserve path and query casing as much as the browser URL parser preserves them.
11. Treat URLs as files only when the path ends with an enabled extension, not when the extension appears only in a query parameter.
12. Do not follow redirects.
13. Do not make network requests to determine file types.

## Extension allowlist

Use a built-in extension allowlist by default, editable in options.

Support both category toggles and individual extension enable/disable controls.

Default categories:

```text
Images: enabled by default
jpg, jpeg, png, gif, webp, svg, avif, bmp, tif, tiff, ico

Video: enabled by default
mp4, mov, webm, avi, mkv, m4v

Audio: enabled by default
mp3, wav, flac, ogg, m4a, aac

Documents: enabled by default
pdf, doc, docx, ppt, pptx, xls, xlsx, csv, txt

Archives: enabled by default
zip, rar, 7z, tar, gz, tar.gz

Web assets: disabled by default
js, css, json, xml, map, wasm, mjs

Custom: disabled or enabled according to settings, empty by default
```

Custom extensions:

- live in a separate Custom category
- can be entered with or without leading dots
- trim whitespace
- lowercase internally for matching
- remove one leading dot if present
- support compound extensions like `tar.gz`, `min.js`, `css.map`
- deduplicate extensions
- validate strictly

Accepted custom extension characters:

```text
letters, numbers, hyphen, underscore, plus, and dots
```

Reject:

- empty entries
- entries made only of dots
- spaces
- slashes
- wildcards
- query strings
- full URLs

Compound extension matching must use longest-match-first behavior.

Example: `tar.gz` should match before `gz`.

Validate that at least one extension source is enabled. If all built-in categories are disabled and Custom is empty or disabled:

- disable Extract in popup
- disable Save/apply behavior in options
- reject imported settings
- show an inline warning

## Extraction sources

Default extraction source:

```text
<a href="...">
```

Normal `href` extraction is mandatory and always enabled in v1. Do not provide a UI control to disable normal `href`.

Optional Advanced sources, disabled by default and remembered as last-used settings:

- `src`
- `srcset`
- audio/video `<source>` tags
- inline text URLs
- `data-*` attributes
- full HTML scan
- anchor `download` attribute detection

Advanced source options are additive.

Hide Advanced options behind a collapsed Advanced section. Remember whether Advanced was last open or collapsed.

### Anchor `download` attribute detection

Support this as an optional Advanced source mode, disabled by default.

It depends on normal `href` extraction.

When enabled, include an `<a href>` URL if:

- the resolved `href` is `http:` or `https:`
- the `href` path does not end in an enabled extension
- the anchor has a `download` attribute
- the `download` attribute value ends in an enabled extension

Use the `download` attribute filename only for detection. Output remains the resolved absolute URL only.

In popup rows, mark these results with source label:

```text
href-download-attribute
```

### Source labels

Popup result rows should show source type, using labels like:

```text
href
href-download-attribute
src
srcset
media-source
inline-text
data-attribute
html-scan
```

Copied and downloaded output remains URL-only.

### DOM timing

Extract from the current live DOM when the user clicks **Extract**.

Do not fetch original page HTML.

JavaScript-rendered links are included only if present in the DOM when extraction runs.

### Iframes

Extract from same-origin iframes only for v1.

Do not try to bypass cross-origin iframe restrictions.

### Hidden links

Include hidden links if they exist in the live DOM:

- hidden anchors
- collapsed sections
- `display: none`
- off-screen elements
- inactive tabs or accordions already present in the DOM

Do not automatically click/load:

- show more buttons
- pagination
- lazy-loaded galleries
- infinite-scroll content

## Filtering

Filtering must be plain text only. No regex in v1.

Include and exclude filters are both supported.

Filter fields:

- Include terms
- Exclude terms

Multiple terms are entered in a single field, comma-separated.

Example:

```text
poster, 1080, cover
```

Match modes:

- Match any term
- Match all terms

Default match mode: match any.

Match targets:

- Full URL
- Filename only
- Domain only
- Path only
- Extension only

Default match target: full URL.

Filtering behavior:

1. Empty include field means include all detected file URLs.
2. Empty exclude field means exclude nothing.
3. Include filters are applied first.
4. Exclude filters are applied second.
5. Exclude always wins if both include and exclude match.
6. Matching is case-insensitive.
7. Terms are literal plain text, not regex.

Filter-layer changes should re-filter instantly without re-extracting:

- include terms
- exclude terms
- match target
- match any/all mode

Extraction-layer changes require clicking **Extract** again:

- Advanced source toggles
- extension allowlist changes
- active tab/page content changes

Popup filter changes should auto-save with a short debounce. There should be no Save button in the popup.

## Deduplication and ordering

Remove duplicate URLs.

Deduplicate by normalized absolute URL after:

- resolving to absolute URL
- keeping only `http:` and `https:`
- removing fragments
- preserving query strings

Preserve first-seen page order.

All results and output use page order only. No alphabetical sorting or grouping in v1.

Do not report how many duplicates were removed.

## Result limits

Preview limit:

```text
10 URLs
```

Output limit:

```text
1,000 URLs
```

Preview shows the first 10 filtered URLs in page order.

Copy and Download include all filtered results up to 1,000 URLs.

The 1,000 URL limit applies after filtering and deduplication.

If more than 10 results exist, show:

```text
Showing first 10 of N URLs. Copy/download includes all N.
```

If more than 1,000 matching URLs exist, show:

```text
Found N matching URLs. Output limited to first 1,000.
```

Use `N` as the uncapped matching count.

## Large page safeguards

Scan selected DOM sources normally.

Deduplicate as candidates are collected.

Do not store unnecessary duplicate raw candidates.

Use an internal raw-candidate safety threshold of 20,000 candidate strings.

If the threshold is hit, stop scanning and show:

```text
Large page detected. Results may be incomplete.
```

The final output cap remains 1,000 filtered URLs.

## Counts and status messages

Show concise counts before and after filtering.

Definitions:

- Found file URLs = unique URLs after source extraction, normalization, extension matching, and deduplication.
- Matching URLs = found URLs after include/exclude filters.
- Output URLs = first 1,000 matching URLs, if capped.

Examples:

```text
Found 412 file URLs. 38 match current filters.
Found 412 file URLs.
Found 1,284 matching URLs. Output limited to first 1,000.
Found 412 file URLs. 0 match current filters.
No file URLs found on this page.
Copied 24 URLs.
Downloaded 24 URLs.
Cannot access this page.
Extracting...
Options changed. Click Extract to refresh results.
```

Use inline popup status messages only. Do not use system notifications.

Expose status messages with `aria-live`.

## Popup UI

Toolbar popup only.

Required controls:

- Extract button
- Include terms field
- Exclude terms field
- Match target selector
- Match any/all selector
- Clear filters button
- Advanced section
- Settings link/button
- Help link/button
- Result count/status
- Scrollable preview list
- Copy URLs button
- Download `.txt` button

Advanced section contains:

- `src`
- `srcset`
- audio/video `<source>`
- inline text URLs
- `data-*` attributes
- full HTML scan
- anchor `download` attribute detection

Normal `href` is mandatory and should not be shown as disableable.

Result rows:

- visually truncate long URLs with CSS such as `text-overflow: ellipsis`
- preserve full URL internally
- set `title` attribute to full URL
- show source type
- do not provide per-row remove/edit/expand/copy in v1
- do not show match highlighting or filter explanations

Buttons:

- Copy URLs copies the exact output text to clipboard.
- Download `.txt` saves the exact same output text.
- Both use one URL per line.
- Disable Copy and Download until there is at least one output URL.
- Disable Extract, Copy, and Download while extracting.

Clear filters button:

- clears include terms
- clears exclude terms
- does not change source options
- does not reset extension allowlist
- does not clear extracted results automatically unless the user clicks Extract again
- saves cleared filter fields

Popup should keep last extracted results while it remains open.

If source options change after extraction, show:

```text
Options changed. Click Extract to refresh results.
```

Filter-only changes should re-filter already extracted candidates instantly.

## Download behavior

Use `chrome.downloads.download` with the `downloads` permission.

The extension downloads only the generated `.txt` file. It must never download the URLs listed inside the text file.

Use normal browser download behavior.

Let Edge decide whether to auto-save or show Save As based on browser settings.

Suggested filename format:

```text
{hostname}-file-urls-{YYYY-MM-DD-HHmm}.txt
```

Example:

```text
example-com-file-urls-2026-06-05-1430.txt
```

Sanitize filename:

- lowercase hostname
- replace non-filename-safe characters with hyphen
- collapse repeated hyphens
- limit length to avoid OS/browser issues

Output file format:

- URL only
- one URL per line
- no header
- no timestamp
- no count
- no bullets
- no numbering
- no metadata

## Settings persistence

Remember last-used options using browser extension storage.

Store:

- include terms
- exclude terms
- match target
- match mode
- selected Advanced source options
- whether Advanced is open
- extension allowlist/category settings
- custom extension list

Do not store extracted URLs.

Do not store extraction history.

Last-used popup settings effectively become defaults.

No separate default profile in v1.

## Options page

Use a minimal options/settings page.

Options page should manage lower-frequency settings:

- extension categories
- individual built-in extensions
- custom extensions
- reset default extensions
- reset all settings
- settings export/import JSON

Do not include a test area in options page.

Do not show active extension categories in the popup.

Add a Settings link or gear in popup that opens the options page without navigating the active tab.

### Reset all settings

Include Reset all settings with confirmation.

It should restore:

- default extension allowlist
- default source options
- empty include/exclude filters
- match target = full URL
- match mode = any
- Advanced collapsed
- cleared saved UI state

It should not affect:

- browser downloads
- files already saved

### Settings export/import

Support settings export/import in v1 using copy-paste JSON, not file upload/download.

Export:

- Options page has Export settings button.
- It shows JSON in a text box users can copy.

Import:

- Options page has Import settings text box.
- User pastes JSON and clicks Import.
- Parse JSON.
- Validate shape, types, known keys, schema version, and extension values.
- If valid, replace current settings entirely.
- If invalid, change nothing.
- Show inline success or error.
- Do not partially apply invalid settings.

Include schema version:

```json
{
  "schemaVersion": 1,
  "settings": {
    "sources": {
      "src": false,
      "srcset": false,
      "mediaSource": false,
      "inlineText": false,
      "dataAttributes": false,
      "htmlScan": false,
      "hrefDownloadAttribute": false
    },
    "filters": {
      "includeTerms": "",
      "excludeTerms": "",
      "matchTarget": "fullUrl",
      "matchMode": "any"
    },
    "ui": {
      "advancedOpen": false
    },
    "extensions": {
      "enabledCategories": ["images", "video", "audio", "documents", "archives"],
      "disabledBuiltIns": [],
      "custom": []
    }
  }
}
```

For v1, accept only `schemaVersion: 1`.

Reject unsupported schema versions.

## Help page

Create `extension/help.html` as bundled user-facing documentation.

Popup Help link opens this page.

There is no `extension/README.md`.

`help.html` should explain:

- what the extension does
- how to use the popup
- how include/exclude filters work
- match targets and match modes
- what Copy URLs does
- what Download `.txt` does
- supported extraction sources
- Advanced options
- limitations
- privacy statement
- permissions explanation

Privacy statement must say:

- runs locally in the browser
- extracts from the active tab only after the user clicks Extract
- does not send URLs to any server
- does not store extracted URLs
- stores settings locally using browser extension storage
- uses browser downloads only to save the generated `.txt` file

Permissions explanation must say:

```text
activeTab: lets the extension access the current page only after you click Extract.
scripting: lets the extension run the extraction code on the current page.
downloads: lets the extension save the generated .txt file.
storage: lets the extension remember your settings.
```

## Visual design

UI copy should be functional.

Use thematic styling only subtly through the icon/name and perhaps light visual accents.

Functional labels:

- Extract
- Copy URLs
- Download .txt
- Clear filters
- Settings
- Help

Support light and dark themes by following system/browser preference using `prefers-color-scheme`.

No manual theme switch in v1.

Keep contrast accessible in both modes.

No external fonts or assets.

## Accessibility

Implement basic accessibility:

- keyboard-navigable popup, options page, and help page
- visible focus states
- labels for form fields
- sufficient color contrast
- disabled buttons have clear state
- status messages exposed via `aria-live`
- do not rely on color alone

English-only UI and documentation for v1.

No localization support.

## Tests

Include automated tests and run them.

### Unit tests

Test pure logic for:

- URL normalization
- `document.baseURI` relative resolution behavior where feasible
- `http:` and `https:` scheme filtering
- fragment removal
- query string preservation
- encoded URL preservation
- extension matching
- case-insensitive extension matching
- compound extension matching
- longest extension match wins
- custom extension validation
- extension category enable/disable behavior
- include filters
- exclude filters
- exclude wins over include
- match any/all modes
- match targets: full URL, filename, domain, path, extension
- deduplication
- page-order preservation
- output cap of 1,000 after filtering and dedupe
- import/export validation
- invalid import changes nothing
- schemaVersion handling

### Browser UI tests

Use Playwright targeting Chromium with the unpacked extension.

Test at least:

- popup opens
- extraction runs on a controlled test page
- normal `href` extraction works
- optional `src`/`srcset`/media/data/inline/html scan behavior where practical
- same-origin iframe extraction where practical
- filters update results
- filter-only changes re-filter without requiring extraction
- source changes require extraction refresh
- preview shows max 10 URLs
- copy output contains all filtered URLs up to 1,000
- download button creates a `.txt`
- output file is URL-only, one URL per line
- options import/export works
- invalid import changes nothing
- reset settings works
- help link opens help page
- inaccessible/restricted page handling where practical

Browser UI tests can use Chromium if Edge is unavailable, but document this.

## Packaging

Include a packaging script, for example:

```bash
npm run package
```

The script should create:

```text
dist/federation-download-helper.zip
```

The ZIP should contain only the extension files needed for installation.

Exclude:

- tests
- `node_modules`
- `.git`
- repo docs outside `extension/`
- tooling files

Verify ZIP contents after packaging.

Root `README.md` must explain:

- how to load unpacked from `extension/`
- how to package the ZIP
- how to install/use the packaged extension
- how to run tests
- Node.js version used
- repo structure
- architecture
- how to modify extension categories
- known limitations
- privacy model
- permissions

## Repo documentation

Create:

```text
README.md
PRIVACY.md
LICENSE
CONTRIBUTING.md
```

### README.md

Include:

- project overview
- repo structure
- architecture
- setup requirements
- actual Node.js version used
- how to load unpacked in Edge
- how to use the toolbar popup
- how to run tests
- how to package
- how to install/use packaged ZIP
- how to modify extension categories
- known limitations
- permissions explanation
- privacy model

### PRIVACY.md

State:

- extension runs locally
- processes only active tab after user action
- does not send extracted URLs anywhere
- does not store extracted URLs
- stores only settings in browser extension storage
- uses downloads permission only to save generated `.txt`
- no telemetry, analytics, ads, or external services

### LICENSE

Use MIT license.

Copyright line:

```text
Copyright (c) 2026 admiraldata
```

### CONTRIBUTING.md

Include:

- project goals and non-goals
- local setup
- how to load unpacked extension
- how to run tests
- code style expectations
- testing expectations for logic and browser UI changes
- privacy constraints: no telemetry, no backend, no external assets
- how to propose changes
- release/package process

Do not include GitHub Actions CI.

Do not include issue templates, PR templates, or GitHub-specific metadata for v1.

## Final verification steps

Before final response:

1. Run unit tests.
2. Run browser UI tests.
3. Fix failures until passing.
4. Run package script.
5. Verify generated ZIP contents.
6. Check extension files are build-free and self-contained.
7. Check no external URLs/assets are used.
8. Check no broad host permissions are requested.
9. Check docs are complete.
10. Commit all changes.
11. Push only if a real remote URL was provided and tests/package passed.

## Final report required

Return a final report with:

- file tree
- commands run
- test results
- package path
- ZIP contents summary
- Node.js version used
- commit hashes
- push status
- known limitations
- any environment-specific caveats

Do not claim success for anything not actually completed.
