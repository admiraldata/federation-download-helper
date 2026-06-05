# Contributing

## Goals

Federation Download Helper is a build-free Manifest V3 Chromium extension for extracting file URLs from the active tab and producing URL-only text output.

## Non-Goals

- No backend.
- No telemetry, analytics, ads, or crash reporting.
- No remote scripts, remote fonts, CDN assets, or external UI frameworks.
- No broad host permissions in v1.
- No login automation or permission bypass.

## Local Setup

```bash
npm install
```

Load `extension/` through `edge://extensions` with Developer mode enabled and **Load unpacked**.

## Testing

Run all automated checks before proposing changes:

```bash
npm test
```

Use unit tests for URL parsing, extension matching, filtering, settings validation, and import/export behavior. Use Playwright tests for popup, options, copy/download, and extension loading behavior.

## Code Style

Keep the extension build-free. Use plain HTML, CSS, and JavaScript. Shared logic should remain pure where practical so it can be unit-tested without a browser extension runtime.

Keep UI copy functional and concise. Preserve accessible labels, visible focus states, and `aria-live` status updates.

## Proposing Changes

Describe the behavior change, update tests for observable behavior, and document any permission or privacy impact. Changes that add external services, telemetry, remote code, or broad host access are outside the v1 project constraints.
