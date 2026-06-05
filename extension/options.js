(async function initOptions(root) {
  let settings = await root.FDH.getSettings();
  const categoryList = document.getElementById("categoryList");
  const status = document.getElementById("status");
  const customEnabled = document.getElementById("customEnabled");
  const customExtensions = document.getElementById("customExtensions");
  const exportText = document.getElementById("exportText");
  const importText = document.getElementById("importText");

  function setStatus(message) {
    status.textContent = message;
  }

  function render() {
    categoryList.replaceChildren();
    const enabledCategories = new Set(settings.extensions.enabledCategories);
    const disabledBuiltIns = new Set(settings.extensions.disabledBuiltIns);
    Object.entries(root.FDH.EXTENSION_CATEGORIES).forEach(([key, category]) => {
      const wrapper = document.createElement("section");
      wrapper.className = "category";
      wrapper.innerHTML = `
        <div class="category-header">
          <label><input type="checkbox" data-category="${key}"> ${category.label}</label>
        </div>
        <div class="extensions"></div>
      `;
      const categoryInput = wrapper.querySelector("[data-category]");
      categoryInput.checked = enabledCategories.has(key);
      categoryInput.addEventListener("change", () => {
        const next = new Set(settings.extensions.enabledCategories);
        if (categoryInput.checked) next.add(key);
        else next.delete(key);
        settings.extensions.enabledCategories = [...next];
      });
      const extensionBox = wrapper.querySelector(".extensions");
      category.extensions.forEach((extension) => {
        const token = `${key}:${extension}`;
        const label = document.createElement("label");
        const input = document.createElement("input");
        input.type = "checkbox";
        input.checked = !disabledBuiltIns.has(token);
        input.addEventListener("change", () => {
          const disabled = new Set(settings.extensions.disabledBuiltIns);
          if (input.checked) disabled.delete(token);
          else disabled.add(token);
          settings.extensions.disabledBuiltIns = [...disabled];
        });
        label.append(input, ` .${extension}`);
        extensionBox.append(label);
      });
      categoryList.append(wrapper);
    });
    customEnabled.checked = settings.extensions.customEnabled;
    customExtensions.value = settings.extensions.custom.join(", ");
  }

  function readForm() {
    settings.extensions.customEnabled = customEnabled.checked;
    const custom = root.FDH.validateCustomExtensions(customExtensions.value);
    if (!custom.ok) return custom;
    settings.extensions.custom = custom.extensions;
    if (!root.FDH.hasActiveExtension(settings)) return { ok: false, error: "Enable at least one extension." };
    return { ok: true };
  }

  async function save() {
    const valid = readForm();
    if (!valid.ok) {
      setStatus(valid.error);
      return false;
    }
    settings = await root.FDH.saveSettings(settings);
    render();
    setStatus("Settings saved.");
    return true;
  }

  document.getElementById("saveButton").addEventListener("click", save);
  document.getElementById("resetExtensionsButton").addEventListener("click", async () => {
    const defaults = root.FDH.mergeSettings();
    settings.extensions = defaults.extensions;
    await root.FDH.saveSettings(settings);
    render();
    setStatus("Default extensions restored.");
  });
  document.getElementById("exportButton").addEventListener("click", () => {
    readForm();
    exportText.value = root.FDH.exportSettings(settings);
    setStatus("Settings exported.");
  });
  document.getElementById("importButton").addEventListener("click", async () => {
    const result = root.FDH.validateImportedSettings(importText.value);
    if (!result.ok) {
      setStatus(result.error);
      return;
    }
    settings = await root.FDH.saveSettings(result.settings);
    render();
    setStatus("Settings imported.");
  });
  document.getElementById("resetAllButton").addEventListener("click", async () => {
    if (!confirm("Reset all Federation Download Helper settings?")) return;
    settings = await root.FDH.resetSettings();
    render();
    setStatus("All settings reset.");
  });

  render();
})(globalThis);
