(async function initPopup(root) {
  const state = {
    settings: await root.FDH.getSettings(),
    extracted: [],
    filtered: { matching: [], output: [], capped: false },
    extracting: false,
    stale: false,
    pageUrl: ""
  };
  const elements = {
    status: document.getElementById("status"),
    extract: document.getElementById("extractButton"),
    includeTerms: document.getElementById("includeTerms"),
    excludeTerms: document.getElementById("excludeTerms"),
    matchTarget: document.getElementById("matchTarget"),
    matchMode: document.getElementById("matchMode"),
    clearFilters: document.getElementById("clearFiltersButton"),
    advancedDetails: document.getElementById("advancedDetails"),
    previewList: document.getElementById("previewList"),
    previewNote: document.getElementById("previewNote"),
    copy: document.getElementById("copyButton"),
    download: document.getElementById("downloadButton"),
    settings: document.getElementById("settingsButton"),
    help: document.getElementById("helpButton")
  };
  const sourceInputs = Array.from(document.querySelectorAll("[data-source]"));
  let saveTimer;

  function setStatus(message) {
    elements.status.textContent = message;
  }

  function syncForm() {
    elements.includeTerms.value = state.settings.filters.includeTerms;
    elements.excludeTerms.value = state.settings.filters.excludeTerms;
    elements.matchTarget.value = state.settings.filters.matchTarget;
    elements.matchMode.value = state.settings.filters.matchMode;
    elements.advancedDetails.open = state.settings.ui.advancedOpen;
    sourceInputs.forEach((input) => {
      input.checked = Boolean(state.settings.sources[input.dataset.source]);
    });
  }

  function applyFilters(message) {
    state.filtered = root.FDH.filterResults(state.extracted, state.settings.filters);
    renderResults();
    if (message) setStatus(message);
    else setStatus(statusForCounts());
  }

  function statusForCounts() {
    const found = state.extracted.length;
    const matching = state.filtered.matching.length;
    if (found === 0) return "No file URLs found on this page.";
    if (state.filtered.capped) return `Found ${matching.toLocaleString()} matching URLs. Output limited to first 1,000.`;
    if (matching === found) return `Found ${found.toLocaleString()} file URLs.`;
    return `Found ${found.toLocaleString()} file URLs. ${matching.toLocaleString()} match current filters.`;
  }

  function renderResults() {
    elements.previewList.replaceChildren();
    state.filtered.matching.slice(0, root.FDH.PREVIEW_LIMIT).forEach((result) => {
      const item = document.createElement("li");
      item.title = result.url;
      const source = document.createElement("span");
      source.className = "source";
      source.textContent = result.source;
      const url = document.createElement("span");
      url.className = "url";
      url.textContent = result.url;
      item.append(source, url);
      elements.previewList.append(item);
    });
    const matching = state.filtered.matching.length;
    elements.previewNote.textContent = matching > root.FDH.PREVIEW_LIMIT
      ? `Showing first 10 of ${matching.toLocaleString()} URLs. Copy/download includes all ${matching.toLocaleString()}.`
      : "";
    updateButtons();
  }

  function updateButtons() {
    const hasOutput = state.filtered.output.length > 0;
    elements.extract.disabled = state.extracting || !root.FDH.hasActiveExtension(state.settings);
    elements.copy.disabled = state.extracting || !hasOutput;
    elements.download.disabled = state.extracting || !hasOutput;
  }

  function saveSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => root.FDH.saveSettings(state.settings).catch((error) => setStatus(error.message)), 200);
  }

  function readFilterForm() {
    state.settings.filters.includeTerms = elements.includeTerms.value;
    state.settings.filters.excludeTerms = elements.excludeTerms.value;
    state.settings.filters.matchTarget = elements.matchTarget.value;
    state.settings.filters.matchMode = elements.matchMode.value;
  }

  function readSourceForm() {
    sourceInputs.forEach((input) => {
      state.settings.sources[input.dataset.source] = input.checked;
    });
    state.settings.ui.advancedOpen = elements.advancedDetails.open;
  }

  async function getActiveTab() {
    const params = new URLSearchParams(location.search);
    const testTabId = Number(params.get("tabId"));
    if (Number.isInteger(testTabId) && testTabId > 0) {
      await chrome.tabs.update(testTabId, { active: true });
      const tab = await chrome.tabs.get(testTabId);
      const testUrl = params.get("tabUrl");
      if (testUrl && !tab.url) tab.url = testUrl;
      return tab;
    }
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    return tab;
  }

  function canAccess(tab) {
    return /^https?:\/\//i.test(tab?.url || "");
  }

  async function extract() {
    const tab = await getActiveTab();
    if (!canAccess(tab)) {
      state.extracted = [];
      state.pageUrl = tab?.url || "";
      applyFilters("Cannot access this page.");
      return;
    }
    state.extracting = true;
    updateButtons();
    setStatus("Extracting...");
    try {
      const files = [
        "shared/defaults.js",
        "shared/urlUtils.js",
        "shared/filters.js",
        "contentExtractor.js"
      ];
      for (const file of files) {
        await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: false }, files: [file] });
      }
      const [{ result }] = await chrome.scripting.executeScript({
        target: { tabId: tab.id, allFrames: false },
        func: (settings) => globalThis.FDH.extractFromDocument(settings.sources, settings),
        args: [state.settings]
      });
      state.extracted = result.results;
      state.pageUrl = result.pageUrl || tab.url;
      state.stale = false;
      applyFilters(result.limited ? "Large page detected. Results may be incomplete." : null);
    } catch {
      state.extracted = [];
      state.pageUrl = tab?.url || "";
      applyFilters("Cannot access this page.");
    } finally {
      state.extracting = false;
      updateButtons();
    }
  }

  function outputText() {
    return state.filtered.output.map((result) => result.url).join("\n");
  }

  elements.extract.addEventListener("click", extract);
  [elements.includeTerms, elements.excludeTerms, elements.matchTarget, elements.matchMode].forEach((element) => {
    element.addEventListener("input", () => {
      readFilterForm();
      saveSoon();
      applyFilters();
    });
  });
  elements.clearFilters.addEventListener("click", () => {
    elements.includeTerms.value = "";
    elements.excludeTerms.value = "";
    readFilterForm();
    saveSoon();
    applyFilters();
  });
  sourceInputs.forEach((input) => {
    input.addEventListener("change", () => {
      readSourceForm();
      saveSoon();
      if (state.extracted.length) {
        state.stale = true;
        setStatus("Options changed. Click Extract to refresh results.");
      }
    });
  });
  elements.advancedDetails.addEventListener("toggle", () => {
    state.settings.ui.advancedOpen = elements.advancedDetails.open;
    saveSoon();
  });
  elements.copy.addEventListener("click", async () => {
    await navigator.clipboard.writeText(outputText());
    setStatus(`Copied ${state.filtered.output.length.toLocaleString()} URLs.`);
  });
  elements.download.addEventListener("click", async () => {
    const blob = new Blob([outputText()], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    await chrome.downloads.download({
      url,
      filename: root.FDH.filenameForUrlList(state.pageUrl),
      saveAs: false
    });
    setStatus(`Downloaded ${state.filtered.output.length.toLocaleString()} URLs.`);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  });
  elements.settings.addEventListener("click", () => chrome.runtime.openOptionsPage());
  elements.help.addEventListener("click", () => chrome.tabs.create({ url: chrome.runtime.getURL("help.html") }));

  syncForm();
  applyFilters("Ready.");
})(globalThis);
