# Decisions Log: `federation-download-helper`

## Repo and product identity

- Repo/package name: `federation-download-helper`.
- Browser extension display name: `Federation Download Helper`.
- Suggested short name: `Fed Download`.
- ZIP output name: `federation-download-helper.zip`.
- Description: `Extract file URLs from the active web page, filter them, and copy or download the results as a text file.`
- UI copy should remain functional.
- Federation/space theme should appear mainly in the name, icon, and subtle visual styling.
- Icons should be original Star Trek-inspired / Federation-style assets, without official Star Trek marks, logos, insignia, typefaces, or protected symbols.

## Core purpose

- Create a Microsoft Edge toolbar extension for extracting file URLs from a web page.
- Primary use case is media files, but it must support any configured file extension.
- The result is URL-only text.
- User can either copy URLs or download them as a `.txt` file.
- The extension downloads only the generated text file. It must not download the URLs listed inside it.

## Browser and architecture

- Build as a Manifest V3 Chromium extension.
- Target Microsoft Edge first.
- Avoid Edge-specific APIs unless required.
- Plain HTML, CSS, and JavaScript for v1.
- No framework.
- No build step for the extension.
- Node tooling is allowed for tests and packaging only.
- Use latest stable Node.js available in the Codex environment.
- `package.json` should include `engines.node >=20`.

## Permissions

Use only:

- `activeTab`
- `scripting`
- `downloads`
- `storage`

Do not request `<all_urls>` or other broad host permissions in v1.

Permission explanations must appear in both `help.html` and `README.md`:

- `activeTab`: lets the extension access the current page only after you click Extract.
- `scripting`: lets the extension run the extraction code on the current page.
- `downloads`: lets the extension save the generated `.txt` file.
- `storage`: lets the extension remember your settings.

## Trigger and scope

- Trigger extraction from the Edge toolbar popup.
- Extract from the active tab only.
- Do not support multi-tab extraction in v1.
- Inject extraction logic on demand only when the user clicks Extract.
- Use `chrome.scripting.executeScript`.
- Do not use a persistent content script in v1.

## Supported pages

- Support normal `http://` and `https://` HTML pages.
- Work on authenticated pages only insofar as the user can already view the active tab.
- Do not store credentials.
- Do not automate login.
- Do not bypass access controls.
- Do not access pages in the background.

Do not support in v1:

- `file://` pages
- `edge://...`
- `chrome://...`
- restricted browser pages
- extension store pages
- browser PDF viewer extraction
- PDF link extraction

Show a clear inline error when extraction cannot access the page.

## File URL definition

A file URL is a URL whose path ends cleanly with a recognized enabled extension before any query string or fragment.

Included examples:

- `https://example.com/file.mp4`
- `https://example.com/file.mp4?token=abc`
- `https://example.com/archive.tar.gz`
- `https://example.com/image.JPG`

Excluded by default:

- `https://example.com/download?file=video.mp4`
- `https://example.com/download/12345`
- `https://example.com/video.mp4/`
- `https://example.com/video.mp4;download=true`

Do not follow redirects.

Do not make network requests to determine file types.

## URL normalization

- Resolve relative URLs to absolute URLs.
- Use `document.baseURI` so `<base href="...">` is respected.
- Include all domains, not only same-origin links.
- Include only `http:` and `https:` URLs.
- Exclude `mailto:`, `tel:`, `javascript:`, `data:`, `blob:`, `chrome:`, `edge:`, and `file:`.
- Remove URL fragments before deduplication and output.
- Preserve query strings exactly.
- Keep URLs encoded as normalized by the browser URL parser.
- Extension matching is case-insensitive.
- Include/exclude filtering is case-insensitive.
- Scheme and hostname may be normalized by the browser URL parser.
- Path and query casing should be preserved as much as the browser parser preserves them.

## Extension allowlist

- Use a built-in extension allowlist by default.
- Let users edit/add extensions in settings.
- Support category enable/disable and individual extension enable/disable.
- Require at least one active extension source.
- If none are active, disable extraction and reject imported settings.

Default categories:

### Images, enabled by default

`jpg, jpeg, png, gif, webp, svg, avif, bmp, tif, tiff, ico`

### Video, enabled by default

`mp4, mov, webm, avi, mkv, m4v`

### Audio, enabled by default

`mp3, wav, flac, ogg, m4a, aac`

### Documents, enabled by default

`pdf, doc, docx, ppt, pptx, xls, xlsx, csv, txt`

### Archives, enabled by default

`zip, rar, 7z, tar, gz, tar.gz`

### Web assets, disabled by default

`js, css, json, xml, map, wasm, mjs`

### Custom

- Separate Custom category.
- Custom extensions are active only when Custom is enabled.
- Custom extensions can be kept saved while temporarily disabled.

Custom extension rules:

- Accept with or without leading dots.
- Trim whitespace.
- Lowercase internally.
- Remove one leading dot if present.
- Support compound extensions such as `tar.gz`, `min.js`, `css.map`.
- Deduplicate.
- Validate strictly.
- Accepted characters: letters, numbers, hyphen, underscore, plus, and dots.
- Reject spaces, slashes, wildcards, query strings, full URLs, empty entries, and entries made only of dots.
- Match compound extensions longest-first, so `tar.gz` wins over `gz`.

## Extraction sources

Default source:

- `<a href="...">`

Normal `href` extraction:

- Mandatory in v1.
- Always enabled.
- No UI control to disable it.

Advanced sources, disabled by default:

- `src`
- `srcset`
- audio/video `<source>` tags
- inline text URLs
- `data-*` attributes
- full HTML scan
- anchor `download` attribute detection

Advanced options:

- Hidden behind an Advanced section.
- Advanced section is collapsed by default.
- Remember whether Advanced was last opened or collapsed.
- Advanced source options are remembered as last-used settings.

Source labels shown in popup rows:

- `href`
- `href-download-attribute`
- `src`
- `srcset`
- `media-source`
- `inline-text`
- `data-attribute`
- `html-scan`

Copied/downloaded output remains URL-only.

## Anchor download attribute detection

- Optional Advanced source mode.
- Disabled by default.
- Controlled under Advanced source options.
- Dependent on normal `href` extraction.
- Since normal `href` is mandatory, this option can be toggled independently.
- Use the `download` attribute filename only for detection.
- Do not annotate or rename output.

Include an anchor URL by this rule only when:

- resolved `href` is `http:` or `https:`
- `href` path does not end in an enabled extension
- anchor has a `download` attribute
- `download` attribute value ends in an enabled extension

Popup source label: `href-download-attribute`.

## DOM behavior

- Extract from the current live DOM when the user clicks Extract.
- Do not fetch original page HTML.
- JavaScript-rendered links are included only if present in the DOM at extraction time.
- Extract from same-origin iframes only.
- Do not bypass cross-origin iframe restrictions.
- Include hidden links if present in the DOM.
- Include hidden anchors, collapsed sections, `display: none`, off-screen elements, and inactive accordions already present in the DOM.
- Do not auto-click Show More.
- Do not traverse pagination.
- Do not trigger lazy galleries or infinite scroll.

## Filtering

- Plain text filters only.
- No regex in v1.
- Support include terms and exclude terms.
- Multiple terms are comma-separated in one text field.
- Terms are matched literally.
- Default match mode: match any term.
- Also support match all terms.
- Include filters apply first.
- Exclude filters apply second.
- Exclude wins if both match.
- Empty include means include all detected file URLs.
- Empty exclude means exclude nothing.

Match targets:

- Full URL
- Filename only
- Domain only
- Path only
- Extension only

Default match target: full URL.

Filter-layer changes re-filter instantly without re-extraction:

- include terms
- exclude terms
- match target
- match any/all mode

Extraction-layer changes require clicking Extract again:

- source options
- extension allowlist changes
- active tab/page content changes

Popup filter changes auto-save with a short debounce.

No Save button in popup.

## Deduplication and order

- Remove duplicate URLs.
- Deduplicate by normalized absolute URL.
- Preserve first-seen page order.
- Use page order only.
- No alphabetical sorting in v1.
- No grouping in v1.
- Do not report duplicate count.

## Result limits

- Popup preview max: 10 URLs.
- Copy/download max: 1,000 URLs.
- 1,000 URL cap applies after filtering and deduplication.
- Preview shows first 10 filtered URLs in page order.
- Copy/download includes all filtered URLs up to 1,000.
- If more than 10, show: `Showing first 10 of N URLs. Copy/download includes all N.`
- If more than 1,000 matching URLs, show: `Found N matching URLs. Output limited to first 1,000.`

## Large page safeguards

- Scan selected DOM sources normally.
- Deduplicate as candidates are collected.
- Avoid storing duplicate raw candidates.
- Internal raw-candidate safety threshold: 20,000 candidate strings.
- If threshold is hit, stop scanning and show: `Large page detected. Results may be incomplete.`
- Final output cap remains 1,000 filtered URLs.

## Counts and messages

Found count means unique file URLs after extraction, normalization, extension matching, and deduplication.

Matching count means found URLs after include/exclude filters.

Output count means first 1,000 matching URLs when capped.

Do not count duplicate raw candidates in found count.

Use inline popup status messages only, not system notifications.

Example messages:

- `Extracting...`
- `Found 412 file URLs. 38 match current filters.`
- `Found 412 file URLs.`
- `Found 1,284 matching URLs. Output limited to first 1,000.`
- `Found 412 file URLs. 0 match current filters.`
- `No file URLs found on this page.`
- `Copied 24 URLs.`
- `Downloaded 24 URLs.`
- `Cannot access this page.`
- `Options changed. Click Extract to refresh results.`

Use `aria-live` for status messages.

## Popup UI

Required popup elements:

- Extract button
- Include terms field
- Exclude terms field
- Match target selector
- Match any/all selector
- Clear filters button
- Advanced section
- Settings link/button
- Help link/button
- result count/status
- scrollable preview list
- Copy URLs button
- Download `.txt` button

Behavior:

- Show extracted URLs in popup before copy/download.
- Show result count.
- Show source type per row.
- Do not allow manually removing individual URLs in v1.
- Do not provide per-row expand/copy in v1.
- Do not show match-highlighting or filter-explanation UI in v1.
- Long URLs visually truncate, but full URL is preserved internally.
- Use `title` attribute for full URL on preview rows.
- Copy/download use full URLs.
- Disable Extract, Copy, and Download while extracting.
- Disable Copy/Download until at least one output URL exists.
- Keep last extracted results while popup remains open.
- Source-option changes after extraction should show stale-results message and require Extract again.
- Filter-only changes should instantly re-filter the already extracted candidate list.

Clear filters:

- Clears include terms.
- Clears exclude terms.
- Does not change source options.
- Does not reset allowlist.
- Does not clear extracted results automatically.
- Saves cleared filter fields.

## Copy/download output

- Output is URL-only.
- One URL per line.
- No metadata.
- No page title.
- No timestamp.
- No count.
- No bullets or numbering.

Copy URLs:

- Copies exact output text to clipboard.

Download `.txt`:

- Uses `chrome.downloads.download`.
- Uses normal browser download behavior.
- Browser decides save location based on user settings.
- Suggested filename derived from hostname and timestamp.

Filename format:

`{hostname}-file-urls-{YYYY-MM-DD-HHmm}.txt`

Filename sanitization:

- lowercase hostname
- replace unsafe characters with `-`
- collapse repeated hyphens
- limit length

## Settings

Remember last-used options using extension storage.

Store:

- include/exclude filters
- match target
- match mode
- Advanced source options
- Advanced open/collapsed state
- extension categories
- disabled built-ins
- custom extensions

Do not store:

- extracted URLs
- extraction history

Last-used popup settings become defaults.

No separate default settings profile in v1.

## Options page

Use a minimal options page for lower-frequency settings.

Options page includes:

- category toggles
- individual built-in extension toggles
- Custom extension management
- Reset default extensions
- Reset all settings
- Export settings JSON
- Import settings JSON

Do not include a test area in the options page.

Do not show active extension categories in popup.

Popup Settings link opens the options page without navigating the active tab.

## Reset behavior

Reset all settings requires confirmation.

Reset all settings restores:

- default extension allowlist
- default source options
- cleared include/exclude filters
- match target full URL
- match mode any
- Advanced collapsed
- saved UI state cleared

It does not affect browser downloads or already saved files.

## Settings import/export

- Use copy-paste JSON only.
- No settings file upload/download in v1.
- Export button shows JSON text for copying.
- Import box accepts JSON text.
- Imported settings replace all current settings after validation.
- Do not merge imports.
- If invalid, change nothing.
- Do not partially apply settings.
- Show inline success/error.
- Include `schemaVersion`.
- v1 accepts only `schemaVersion: 1`.
- Unsupported schema versions are rejected.

## Documentation

Docs required:

- `README.md`
- `PRIVACY.md`
- `LICENSE`
- `CONTRIBUTING.md`
- `extension/help.html`

No `extension/README.md`.

`help.html` is the only user-facing browser help document and should open from the popup Help link.

Root `README.md` is for developers and repo users.

`README.md` should include:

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

`PRIVACY.md` should state:

- extension runs locally
- processes only active tab after user action
- does not send extracted URLs anywhere
- does not store extracted URLs
- stores only settings in extension storage
- downloads permission only saves generated `.txt`
- no telemetry, analytics, ads, or external services

`CONTRIBUTING.md` should include:

- project goals and non-goals
- local setup
- how to load unpacked extension
- how to run tests
- code style expectations
- testing expectations
- privacy constraints
- how to propose changes
- release/package process

`LICENSE`:

- MIT License
- Copyright owner: `admiraldata`
- Copyright year: 2026

## Help page

`extension/help.html` should explain:

- what the extension does
- how to use it
- filters
- match targets
- match modes
- copy vs download
- supported sources
- Advanced options
- limitations
- privacy
- permissions

Privacy statement in help must say:

- runs locally in the browser
- extracts from active tab only after Extract click
- does not send URLs to a server
- does not store extracted URLs
- stores settings locally using browser extension storage
- uses browser downloads only for the generated `.txt` file

## Visual and accessibility

- Support light and dark UI.
- Follow system/browser preference using `prefers-color-scheme`.
- No manual theme switch in v1.
- No external fonts, icon libraries, CSS frameworks, CDN assets, or remote scripts.
- UI should be keyboard-navigable.
- Form fields need labels.
- Buttons need clear disabled states.
- Focus states must be visible.
- Use sufficient contrast.
- Do not rely on color alone.
- Status messages use `aria-live`.
- English only in v1.
- No localization support.

## Tests

Include automated tests and execute them.

Unit tests required for:

- URL normalization
- relative URL resolution
- fragment removal
- query preservation
- encoded URL preservation
- scheme filtering
- extension matching
- case-insensitive extension matching
- compound extension matching
- longest extension match behavior
- custom extension validation
- category enable/disable logic
- include filters
- exclude filters
- exclude wins
- match any/all
- all match targets
- deduplication
- page order
- 1,000-result cap after filtering and deduplication
- settings import/export validation
- invalid import changes nothing
- schemaVersion handling

Browser UI tests required for:

- popup opens
- extraction runs on a controlled test page
- normal `href` extraction
- optional source behavior where practical
- same-origin iframe extraction where practical
- filters update results
- filter-only changes re-filter without extraction
- source changes require extraction refresh
- preview max 10
- copy includes all filtered URLs up to 1,000
- download creates URL-only `.txt`
- options import/export
- invalid import changes nothing
- reset settings
- help link opens help page
- inaccessible/restricted page handling where practical

Use Playwright for browser UI tests targeting Chromium. Edge is preferred only if available.

## Packaging

Include packaging script, such as `npm run package`.

Package output:

`dist/federation-download-helper.zip`

ZIP contains only extension files needed for installation.

Exclude:

- tests
- `node_modules`
- `.git`
- repo docs outside `extension/`
- tooling files

Verify ZIP contents after packaging.

## Git and repo process

- Codex should create the full repository, not just a plan.
- Codex should run tests and fix failures until passing.
- Codex should package and verify the ZIP.
- Codex should initialize git if needed.
- Codex should commit regularly.
- Use simple descriptive commit messages, not conventional commits.
- Final push only after all tests and packaging pass.
- Include placeholder `<GIT_REMOTE_URL>` in the execution prompt.
- If placeholder is not replaced, do not push.
- If no remote is configured, report that clearly.

## No GitHub metadata

Do not include in v1:

- GitHub Actions CI
- issue templates
- PR templates
- other GitHub-specific metadata

## Final Codex report

Codex final report should include:

- file tree
- commands run
- test results
- package path
- ZIP contents summary
- Node.js version used
- commit hashes
- push status
- known limitations
- environment-specific caveats

Codex must not claim success for work it did not actually complete.
