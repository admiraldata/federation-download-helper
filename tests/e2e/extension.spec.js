const { test, expect, chromium } = require("@playwright/test");
const path = require("node:path");
const fs = require("node:fs/promises");
const os = require("node:os");
const http = require("node:http");

const sourceExtensionPath = path.resolve(__dirname, "../../extension");

test.describe("Federation Download Helper extension", () => {
  let context;
  let extensionId;
  let userDataDir;
  let downloadsDir;
  let extensionPath;
  let server;
  let routes;
  let baseUrl;

  test.beforeEach(async () => {
    routes = new Map();
    server = http.createServer((req, res) => {
      res.setHeader("content-type", "text/html; charset=utf-8");
      res.end(routes.get(req.url) || "<!doctype html><p>missing</p>");
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
    extensionPath = await fs.mkdtemp(path.join(os.tmpdir(), "fdh-extension-"));
    await fs.cp(sourceExtensionPath, extensionPath, { recursive: true });
    const manifestPath = path.join(extensionPath, "manifest.json");
    const manifest = JSON.parse(await fs.readFile(manifestPath, "utf8"));
    manifest.host_permissions = [`${baseUrl}/*`];
    await fs.writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
    userDataDir = await fs.mkdtemp(path.join(os.tmpdir(), "fdh-profile-"));
    downloadsDir = await fs.mkdtemp(path.join(os.tmpdir(), "fdh-downloads-"));
    context = await chromium.launchPersistentContext(userDataDir, {
      channel: "chromium",
      acceptDownloads: true,
      downloadsPath: downloadsDir,
      args: [
        `--disable-extensions-except=${extensionPath}`,
        `--load-extension=${extensionPath}`
      ]
    });
    let [worker] = context.serviceWorkers();
    if (!worker) worker = await context.waitForEvent("serviceworker", { timeout: 10000 }).catch(() => null);
    extensionId = worker ? worker.url().split("/")[2] : "extension";
  });

  test.afterEach(async () => {
    if (context) await context.close();
    if (server) await new Promise((resolve) => server.close(resolve));
    await fs.rm(userDataDir, { recursive: true, force: true });
    await fs.rm(downloadsDir, { recursive: true, force: true });
    await fs.rm(extensionPath, { recursive: true, force: true });
    context = null;
  });

  async function tabId(page) {
    await page.bringToFront();
    let [worker] = context.serviceWorkers();
    if (!worker) worker = await context.waitForEvent("serviceworker");
    const id = await worker.evaluate(async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      return tab && tab.id;
    });
    if (!id) throw new Error(`Unable to find tab id for ${page.url()}`);
    return id;
  }

  async function popupFor(page) {
    const id = await tabId(page);
    const popup = await context.newPage();
    await popup.goto(`chrome-extension://${extensionId}/popup.html?tabId=${id}&tabUrl=${encodeURIComponent(page.url())}`);
    await popup.evaluate(() => {
      window.__clipboardText = "";
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: async (text) => {
            window.__clipboardText = text;
          },
          readText: async () => window.__clipboardText
        }
      });
    });
    return popup;
  }

  test("popup extracts hrefs, refilters without extraction, copies, and downloads URL-only output", async () => {
    const page = await context.newPage();
    routes.set("/files", `
      <a href="https://example.com/a.mp4#x">A</a>
      <a href="https://example.com/a.mp4">Duplicate</a>
      <a href="https://example.com/poster.jpg">Poster</a>
      ${Array.from({ length: 12 }, (_, i) => `<a href="https://example.com/${i}.png">${i}</a>`).join("")}
    `);
    await page.goto(`${baseUrl}/files`);
    const popup = await popupFor(page);
    await expect(popup.getByRole("button", { name: "Copy URLs" })).toBeDisabled();
    await popup.getByRole("button", { name: "Extract" }).click();
    await expect(popup.locator("#status")).toContainText("Found");
    await expect(popup.locator("#previewList li")).toHaveCount(10);
    await expect(popup.locator("#previewNote")).toContainText("Showing first 10");

    await popup.locator("#includeTerms").fill("poster");
    await expect(popup.locator("#status")).toContainText("1 match current filters");
    await expect(popup.locator("#previewList li")).toHaveCount(1);

    await popup.getByRole("button", { name: "Clear filters" }).click();
    await expect(popup.locator("#previewList li")).toHaveCount(10);
    await popup.getByRole("button", { name: "Copy URLs" }).click();
    const clipboard = await popup.evaluate(() => navigator.clipboard.readText());
    expect(clipboard.split("\n")[0]).toBe("https://example.com/a.mp4");
    expect(clipboard).not.toContain("#x");

    const downloadPromise = popup.waitForEvent("download");
    await popup.getByRole("button", { name: "Download .txt" }).click();
    const download = await downloadPromise;
    const saved = await download.path();
    const content = await fs.readFile(saved, "utf8");
    expect(content).toBe(clipboard);
    expect(content.split("\n").every((line) => line.startsWith("https://"))).toBe(true);
  });

  test("advanced sources are opt-in and source changes mark existing results stale", async () => {
    const page = await context.newPage();
    routes.set("/advanced", `<img src="https://example.com/image.jpg"><a href="https://example.com/base.mp4">Base</a>`);
    await page.goto(`${baseUrl}/advanced`);
    const popup = await popupFor(page);
    await popup.getByRole("button", { name: "Extract" }).click();
    await expect(popup.locator("#previewList li")).toHaveCount(1);
    await popup.locator("summary").click();
    await popup.locator('[data-source="src"]').check();
    await expect(popup.locator("#status")).toContainText("Options changed");
    await popup.getByRole("button", { name: "Extract" }).click();
    await expect(popup.locator("#previewList li")).toHaveCount(2);
  });

  test("one-level directory source extracts files from same-origin child listings", async () => {
    const page = await context.newPage();
    routes.set("/unused/", `
      <a href="/">Go up</a>
      <a href="/unused/Movie%20A/">Movie A</a>
      <a href="/other/">Sibling</a>
      <a href="https://example.com/offsite/">Offsite</a>
    `);
    routes.set("/unused/Movie%20A/", `
      <a href="feature.mp4#watch">Feature</a>
      <a href="poster.jpg">Poster</a>
    `);
    await page.goto(`${baseUrl}/unused/`);
    const popup = await popupFor(page);
    await popup.locator("summary").click();
    await popup.locator('[data-source="oneLevelDirectoryPages"]').check();
    await popup.getByRole("button", { name: "Extract" }).click();

    await expect(popup.locator("#status")).toContainText("Found 2 file URLs");
    await expect(popup.locator("#previewList li")).toHaveCount(2);
    await expect(popup.locator("#previewList")).toContainText("one-level-href");
    await expect(popup.locator("#previewList")).toContainText(`${baseUrl}/unused/Movie%20A/feature.mp4`);
  });

  test("options export, invalid import, valid import, reset, and help page work", async () => {
    const popup = await context.newPage();
    await popup.goto(`chrome-extension://${extensionId}/popup.html`);
    const helpPromise = context.waitForEvent("page");
    await popup.getByRole("button", { name: "Help" }).click();
    const help = await helpPromise;
    await expect(help.locator("h1")).toContainText("Federation Download Helper");

    const options = await context.newPage();
    await options.goto(`chrome-extension://${extensionId}/options.html`);
    await options.getByRole("button", { name: "Export settings" }).click();
    const exported = await options.locator("#exportText").inputValue();
    expect(JSON.parse(exported).schemaVersion).toBe(1);

    await options.locator("#importText").fill(JSON.stringify({ schemaVersion: 2, settings: {} }));
    await options.getByRole("button", { name: "Import settings" }).click();
    await expect(options.locator("#status")).toContainText("Unsupported");

    const imported = JSON.parse(exported);
    imported.settings.filters.includeTerms = "mp4";
    await options.locator("#importText").fill(JSON.stringify(imported));
    await options.getByRole("button", { name: "Import settings" }).click();
    await expect(options.locator("#status")).toContainText("Settings imported");

    options.on("dialog", (dialog) => dialog.accept());
    await options.getByRole("button", { name: "Reset all settings" }).click();
    await expect(options.locator("#status")).toContainText("All settings reset");
  });
});
