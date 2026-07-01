const SettingsView = {
  async render(container) {
    container.innerHTML = `
      <section class="mt-8 mb-6">
        <h2 class="text-4xl font-black text-on-surface mb-2 tracking-tight">Settings</h2>
        <p class="text-base text-on-surface-variant">App configuration</p>
      </section>

      <div id="settings-content" class="flex flex-col gap-4">
        <div class="flex items-center justify-center h-32">
          <div class="animate-spin rounded-full h-6 w-6 border-2 border-primary-fixed border-t-transparent"></div>
        </div>
      </div>
    `;

    await this.load();
  },

  async load() {
    const content = document.getElementById("settings-content");
    try {
      const settings = await API.getSettings();
      content.innerHTML = `
        <div class="bg-surface border border-outline-variant rounded-xl p-gutter">
          <h3 class="text-sm font-semibold text-on-surface mb-4">Downloads</h3>
          <div class="flex flex-col gap-4">
            ${this.field("max_concurrent_downloads", "Max Concurrent", settings.max_concurrent_downloads, "number", "Maximum simultaneous downloads")}
            ${this.field("default_output_template", "Output Template", settings.default_output_template, "text", "e.g. %(title)s-%(id)s.%(ext)s")}
            ${this.field("rate_limit", "Rate Limit", settings.rate_limit, "text", "e.g. 5M or 500K (leave empty for no limit)")}
          </div>
        </div>

        <div class="bg-surface border border-outline-variant rounded-xl p-gutter">
          <h3 class="text-sm font-semibold text-on-surface mb-4">Network</h3>
          <div class="flex flex-col gap-4">
            ${this.field("proxy", "Proxy URL", settings.proxy, "text", "e.g. http://proxy:8080")}
          </div>
        </div>

        <div class="bg-surface border border-outline-variant rounded-xl p-gutter">
          <h3 class="text-sm font-semibold text-on-surface mb-4">Post-Processing</h3>
          <div class="flex flex-col gap-4">
            <div class="flex items-center justify-between">
              <div>
                <label class="text-sm text-on-surface">Extract Audio</label>
                <p class="text-xs text-on-surface-variant">Convert to audio after download</p>
              </div>
              <label class="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" class="setting-toggle sr-only peer" data-key="extract_audio" ${settings.extract_audio === "true" ? "checked" : ""}>
                <div class="w-10 h-5 bg-surface-container-high rounded-full peer peer-checked:bg-primary-fixed after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-5"></div>
              </label>
            </div>
            ${this.field("audio_format", "Audio Format", settings.audio_format, "select", "", { options: ["mp3", "aac", "flac", "opus", "wav"] })}
            <div class="flex items-center justify-between">
              <div>
                <label class="text-sm text-on-surface">Embed Metadata</label>
                <p class="text-xs text-on-surface-variant">Add title, artist, etc. to file</p>
              </div>
              <label class="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" class="setting-toggle sr-only peer" data-key="embed_metadata" ${settings.embed_metadata === "true" ? "checked" : ""}>
                <div class="w-10 h-5 bg-surface-container-high rounded-full peer peer-checked:bg-primary-fixed after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-5"></div>
              </label>
            </div>
            <div class="flex items-center justify-between">
              <div>
                <label class="text-sm text-on-surface">Embed Thumbnail</label>
                <p class="text-xs text-on-surface-variant">Add thumbnail as cover art</p>
              </div>
              <label class="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" class="setting-toggle sr-only peer" data-key="embed_thumbnail" ${settings.embed_thumbnail === "true" ? "checked" : ""}>
                <div class="w-10 h-5 bg-surface-container-high rounded-full peer peer-checked:bg-primary-fixed after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-5"></div>
              </label>
            </div>
          </div>
        </div>

        <button id="save-settings-btn" class="w-full h-12 bg-primary-fixed text-on-primary-fixed font-semibold rounded-lg primary-glow active:scale-[0.98] transition-all flex items-center justify-center gap-2">
          <span class="material-symbols-outlined" style="font-variation-settings: 'FILL' 1;">save</span>
          Save Settings
        </button>
        <p id="settings-status" class="text-center text-sm hidden"></p>
      `;
      this.bindEvents();
    } catch (e) {
      content.innerHTML = `<div class="text-error text-sm text-center py-8">${e.message}</div>`;
    }
  },

  field(key, label, value, type, placeholder, extra) {
    const id = `setting-${key}`;
    if (type === "select") {
      const opts = (extra?.options || []).map(
        (o) => `<option value="${o}" ${value === o ? "selected" : ""}>${o.toUpperCase()}</option>`
      ).join("");
      return `
        <div class="flex flex-col gap-1.5">
          <label for="${id}" class="text-sm text-on-surface">${label}</label>
          <select id="${id}" class="w-full bg-surface-container-high border border-outline-variant rounded-lg px-3 py-2.5 text-sm text-on-surface focus:ring-1 focus:ring-primary-fixed">
            ${opts}
          </select>
        </div>`;
    }
    return `
      <div class="flex flex-col gap-1.5">
        <label for="${id}" class="text-sm text-on-surface">${label}</label>
        <input id="${id}" type="${type}" value="${(value || "").replace(/"/g, "&quot;")}" placeholder="${placeholder || ""}" class="w-full bg-surface-container-high border border-outline-variant rounded-lg px-3 py-2.5 text-sm text-on-surface placeholder-[#666666] focus:ring-1 focus:ring-primary-fixed"/>
      </div>`;
  },

  bindEvents() {
    document.getElementById("save-settings-btn").addEventListener("click", async () => {
      const data = {};
      document.querySelectorAll("input[id^='setting-'], select[id^='setting-']").forEach((el) => {
        const key = el.id.replace("setting-", "");
        data[key] = el.value;
      });
      document.querySelectorAll(".setting-toggle").forEach((el) => {
        data[el.dataset.key] = el.checked ? "true" : "false";
      });

      try {
        await API.updateSettings(data);
        const status = document.getElementById("settings-status");
        status.textContent = "Settings saved successfully";
        status.className = "text-center text-sm text-secondary";
        status.classList.remove("hidden");
        setTimeout(() => status.classList.add("hidden"), 3000);
      } catch (e) {
        const status = document.getElementById("settings-status");
        status.textContent = `Error: ${e.message}`;
        status.className = "text-center text-sm text-error";
        status.classList.remove("hidden");
      }
    });
  },
};
