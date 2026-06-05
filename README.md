# Federation Download Helper

Federation Download Helper is a build-free Manifest V3 Chromium extension for Microsoft Edge. It extracts file URLs from the current active page after the user clicks **Extract**, then lets the user copy the resulting URL list or download it as a `.txt` file.

The extension is local-only: no backend, no telemetry, no analytics, no remote assets, and no external API calls.

## Requirements

- Node.js `v22.22.3` was used while building and verifying this repository.
- `package.json` requires Node.js `>=20`.
- Microsoft Edge for manual loading, or Chromium for automated Playwright tests.

## Repository Structure

```text
extension/          Manifest V3 extension source loaded directly by the browser
extension/shared/   Pure URL, filter, settings, and storage helpers
docs/               Original implementation prompt and decisions log
scripts/            Node tooling for packaging
tests/unit/         Node unit tests for pure logic
tests/e2e/          Playwright extension UI tests
dist/               Generated ZIP output
```

## Project Source Notes

This repository was originally built from two planning documents that are kept under `docs/`:

- `docs/implementation-prompt.md`: the original implementation prompt used to create the extension.
- `docs/decisions-log.md`: the product and technical decisions captured before implementation.

## Architecture

The extension has no build step. `extension/manifest.json` registers the toolbar popup and options page. The popup loads local shared scripts, reads settings from `chrome.storage.local`, and injects extraction code into the active tab only after **Extract** is clicked using `chrome.scripting.executeScript`.

`contentExtractor.js` scans the live DOM for enabled sources, resolves URLs against `document.baseURI`, keeps only `http:` and `https:` URLs, removes fragments, matches enabled file extensions against URL paths, deduplicates in page order, and returns URL-only results to the popup.

The options page owns extension categories, individual extension toggles, custom extensions, import/export JSON, and reset flows.

## Load Unpacked In Edge

1. Open `edge://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked**.
4. Select this repository's `extension/` directory.
5. Pin or open **Federation Download Helper** from the toolbar.

## Use The Popup

1. Visit a normal `http://` or `https://` page.
2. Open the toolbar popup.
3. Click **Extract**.
4. Optionally filter with include/exclude terms, match target, and match mode.
5. Use **Copy URLs** or **Download .txt**.

Copy and download output is identical: URL-only text, one URL per line, capped at the first 1,000 filtered URLs.

For directory index pages, open **Advanced sources** and enable **one-level directory pages**. This fetches same-origin child directory pages linked from the current page and extracts file URLs from those pages. It does not recurse beyond one level, does not follow redirects, and does not fetch off-site links.

## FAQ

### Why does a Basic Auth directory page say `Cannot access this page`?

If the page URL includes embedded credentials, such as `https://user:password@example.com/files/`, browser extension APIs and page `fetch()` calls can behave differently from normal top-level navigation. The extension may fail to inject into the page or may be unable to fetch one-level child directory pages.

Use the page without credentials in the address bar, for example `https://example.com/files/`, then let the browser prompt for Basic Auth or use the site's normal login flow. After the directory listing is visible in the tab, open the extension popup and click **Extract**.

If the message still appears, check the browser's extension site access settings and make sure Federation Download Helper is allowed to run on that host. The extension still does not store credentials, automate login, or bypass permissions.

### How do I extract files from one level inside a directory listing?

Open the popup, expand **Advanced sources**, enable **one-level directory pages**, then click **Extract**. The extension fetches same-origin child directory links from the current page and extracts matching file URLs from those child pages.

This is intentionally limited: it does not recurse into grandchildren, does not fetch off-site links, does not follow redirects, and does not infer file types with network requests.

## Modify Extension Categories

Open the extension settings page from the popup. You can enable or disable categories, disable individual built-in extensions, and add custom extensions. Custom extensions may include compound extensions such as `tar.gz`, `min.js`, and `css.map`.

At least one extension source must remain enabled.

## Run Tests

```bash
npm install
npm test
```

Unit tests run with Node's built-in test runner. Browser UI tests use Playwright with Chromium and load the unpacked extension from `extension/`.

If Playwright has not downloaded Chromium yet, run:

```bash
npx playwright install chromium
```

## Package

```bash
npm run package
```

This creates:

```text
dist/federation-download-helper.zip
```

The ZIP contains only the files under `extension/`, which are the installable extension files. It excludes tests, `node_modules`, `.git`, repo documentation, and tooling.

## Install Packaged ZIP

Unzip `dist/federation-download-helper.zip` and load the extracted folder through `edge://extensions` with **Load unpacked**. For store submission, upload the ZIP through the normal Microsoft Edge Add-ons package flow.

## Permissions

- `activeTab`: lets the extension access the current page only after you click Extract.
- `scripting`: lets the extension run the extraction code on the current page.
- `downloads`: lets the extension save the generated `.txt` file.
- `storage`: lets the extension remember your settings.

No broad host permissions such as `<all_urls>` are requested.

## Privacy Model

The extension runs locally in the browser. It processes only the active tab after user action, does not send extracted URLs anywhere, does not store extracted URLs or history, stores only settings in browser extension storage, and uses the downloads permission only to save the generated `.txt` file.

## Known Limitations

- Supports normal `http://` and `https://` HTML pages only.
- Does not support `file://`, `edge://`, `chrome://`, restricted browser pages, extension store pages, PDF viewer extraction, or PDF content parsing.
- Does not click pagination, show-more controls, lazy galleries, or infinite-scroll content.
- Does not follow redirects or make network requests to infer file types.
- Same-origin iframes are scanned where browser access allows it; cross-origin iframes are skipped.
- One-level directory extraction is same-origin only and non-recursive.
