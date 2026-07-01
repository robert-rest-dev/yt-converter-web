const HomeView = {
  state: {
    url: "",
    info: null,
    selectedFormatId: null,
    trimStart: 0,
    trimEnd: 0,
    activeDownloads: [],
  },

  async render(container) {
    container.innerHTML = `
      <section class="mt-8 mb-6 text-center">
        <h2 class="text-4xl font-black text-on-surface mb-2 tracking-tight">Download</h2>
        <p class="text-base text-on-surface-variant">Paste a URL to get started</p>
      </section>

      <section class="mb-6">
        <div class="relative">
          <input id="url-input" class="w-full h-16 bg-surface border border-outline-variant rounded-xl px-6 pr-14 text-base text-on-surface placeholder-[#666666] transition-all duration-300" placeholder="Paste YouTube URL here..." type="text"/>
          <button id="paste-btn" class="absolute right-4 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-primary-fixed transition-colors" title="Paste from clipboard">
            <span class="material-symbols-outlined">content_paste</span>
          </button>
        </div>
      </section>

      <div id="preview-section" class="hidden"></div>

      <div id="format-section" class="hidden"></div>

      <div id="options-section" class="hidden"></div>

      <button id="download-btn" class="hidden w-full h-16 bg-primary-fixed text-on-primary-fixed font-semibold text-lg rounded-xl primary-glow active:scale-[0.98] transition-all flex items-center justify-center gap-3 mb-8">
        <span class="material-symbols-outlined" style="font-variation-settings: 'FILL' 1;">download</span>
        Download Now
      </button>

      <section id="active-downloads-section" class="hidden">
        <h3 class="text-sm font-semibold text-on-surface-variant uppercase tracking-wider mb-4">Active Downloads</h3>
        <div id="active-downloads-list" class="flex flex-col gap-3"></div>
      </section>
    `;

    this.bindEvents();
  },

  bindEvents() {
    const input = document.getElementById("url-input");
    const pasteBtn = document.getElementById("paste-btn");

    let debounceTimer;
    input.addEventListener("input", () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => this.fetchInfo(input.value.trim()), 600);
    });

    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        clearTimeout(debounceTimer);
        this.fetchInfo(input.value.trim());
      }
    });

    pasteBtn.addEventListener("click", async () => {
      try {
        const text = await navigator.clipboard.readText();
        input.value = text;
        this.fetchInfo(text.trim());
      } catch {
        input.focus();
        document.execCommand("paste");
      }
    });

    document.getElementById("download-btn").addEventListener("click", () => {
      this.startDownload();
    });
  },

  async fetchInfo(url) {
    if (!url) return;
    this.state.url = url;

    const previewSection = document.getElementById("preview-section");
    previewSection.classList.remove("hidden");
    previewSection.innerHTML = `
      <div class="bg-surface border border-outline-variant rounded-xl p-gutter mb-6">
        <div class="flex items-center justify-center h-32">
          <div class="animate-spin rounded-full h-8 w-8 border-2 border-primary-fixed border-t-transparent"></div>
        </div>
      </div>
    `;

    try {
      const info = await API.getFormats(url);
      this.state.info = info;
      this.renderPreview(info);
      this.renderFormatSelector(info);
      this.renderOptions(info);
      document.getElementById("download-btn").classList.remove("hidden");
    } catch (e) {
      previewSection.innerHTML = `
        <div class="bg-surface border border-outline-variant rounded-xl p-gutter mb-6">
          <div class="flex items-center gap-3 text-error">
            <span class="material-symbols-outlined">error</span>
            <p class="text-sm">${e.message}</p>
          </div>
        </div>
      `;
    }
  },

  renderPreview(info) {
    const section = document.getElementById("preview-section");
    const duration = info.duration
      ? `${Math.floor(info.duration / 60)}m ${Math.floor(info.duration % 60)}s`
      : "";
    const formats = info.formats || [];
    const bestVideo = formats
      .filter((f) => f.vcodec && f.vcodec !== "none")
      .sort((a, b) => (b.height || 0) - (a.height || 0))[0];
    const size = bestVideo?.filesize
      ? `${(bestVideo.filesize / 1024 / 1024).toFixed(1)} MB`
      : "";

    section.innerHTML = `
      <div class="bg-surface border border-outline-variant rounded-xl p-gutter overflow-hidden mb-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div class="flex flex-col sm:flex-row gap-4">
          <div class="relative aspect-video sm:w-48 bg-surface-container-high rounded-lg overflow-hidden flex-shrink-0">
            <img class="w-full h-full object-cover" src="${info.thumbnail || ''}" alt="${info.title}" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22200%22 height=%22112%22><rect fill=%22%232A2A2A%22 width=%22200%22 height=%22112%22/></svg>'"/>
            <div class="absolute bottom-2 right-2 bg-black/80 px-2 py-0.5 rounded text-[10px] font-bold text-white">${duration}</div>
          </div>
          <div class="flex flex-col justify-center gap-1 min-w-0">
            <h3 class="text-lg font-semibold text-on-surface line-clamp-2">${info.title || "Untitled"}</h3>
            <div class="flex flex-wrap gap-x-4 gap-y-1">
              <span class="text-xs font-semibold text-on-surface-variant flex items-center gap-1">
                <span class="material-symbols-outlined text-[14px]">schedule</span> ${duration}
              </span>
              ${size ? `<span class="text-xs font-semibold text-on-surface-variant flex items-center gap-1">
                <span class="material-symbols-outlined text-[14px]">hard_drive</span> ${size}
              </span>` : ""}
            </div>
          </div>
        </div>
      </div>
    `;
  },

  renderFormatSelector(info) {
    const section = document.getElementById("format-section");
    section.classList.remove("hidden");

    const formats = info.formats || [];
    const videos = formats.filter((f) => f.vcodec && f.vcodec !== "none");
    const audios = formats.filter((f) => f.acodec && f.acodec !== "none" && (!f.vcodec || f.vcodec === "none"));

    let html = `
      <div class="bg-surface border border-outline-variant rounded-xl p-gutter mb-6">
        <div class="flex items-center gap-3 mb-4">
          <label class="text-xs font-semibold text-on-surface-variant uppercase tracking-wider">Format</label>
          <div class="flex p-0.5 bg-surface-container-high rounded-lg">
            <button class="format-tab px-4 py-1.5 rounded-md text-xs font-semibold transition-all" data-type="video">Video</button>
            <button class="format-tab px-4 py-1.5 rounded-md text-xs font-semibold transition-all" data-type="audio">Audio</button>
          </div>
        </div>
        <div id="format-list" class="max-h-64 overflow-y-auto flex flex-col gap-1">
    `;

    const allFormats = [...videos, ...audios];

    if (allFormats.length === 0) {
      html += `<p class="text-sm text-on-surface-variant text-center py-4">No formats available</p>`;
    } else {
      allFormats.forEach((f, i) => {
        const isVideo = f.vcodec && f.vcodec !== "none";
        const label = isVideo
          ? `${f.height || "?"}p · ${f.ext?.toUpperCase() || "?"} · ${f.format_note || ""}`
          : `${f.ext?.toUpperCase() || "?"} · ${(f.tbr || 0).toFixed(0)}kbps`;
        const size = f.filesize ? ` (${(f.filesize / 1024 / 1024).toFixed(1)}MB)` : "";
        const typeClass = isVideo ? "video" : "audio";
        html += `
          <label class="format-option flex items-center gap-3 p-3 rounded-lg cursor-pointer hover:bg-surface-container-high transition-colors ${i === 0 ? 'selected bg-surface-container-high' : ''}" data-type="${typeClass}" data-format-id="${f.format_id}">
            <input type="radio" name="format" value="${f.format_id}" class="hidden" ${i === 0 ? "checked" : ""}>
            <div class="w-4 h-4 rounded-full border-2 ${i === 0 ? 'border-primary-fixed bg-primary-fixed' : 'border-outline-variant'} flex-shrink-0 flex items-center justify-center">
              ${i === 0 ? '<div class="w-1.5 h-1.5 rounded-full bg-on-primary-fixed"></div>' : ''}
            </div>
            <div class="flex-1 min-w-0">
              <div class="text-sm font-medium text-on-surface truncate">${label}</div>
              <div class="text-xs text-on-surface-variant">${f.ext?.toUpperCase() || ""}${size}${isVideo ? ` · ${f.vcodec || ""}` : ` · ${f.acodec || ""}`}</div>
            </div>
          </label>
        `;
      });
    }

    html += `
        </div>
      </div>
      <script>
    `;

    section.innerHTML = html;
    this.bindFormatEvents();
    this.selectFormat(allFormats[0]?.format_id || "");
  },

  bindFormatEvents() {
    document.querySelectorAll(".format-option").forEach((el) => {
      el.addEventListener("click", () => {
        const formatId = el.dataset.formatId;
        this.selectFormat(formatId);
      });
    });

    const tabs = document.querySelectorAll(".format-tab");
    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        tabs.forEach((t) => {
          t.classList.remove("bg-surface", "border", "border-primary-fixed", "text-primary-fixed");
          t.classList.add("text-on-surface-variant");
        });
        tab.classList.add("bg-surface", "border", "border-primary-fixed", "text-primary-fixed");
        tab.classList.remove("text-on-surface-variant");

        const type = tab.dataset.type;
        document.querySelectorAll(".format-option").forEach((el) => {
          if (el.dataset.type === type || type === "all") {
            el.classList.remove("hidden");
          } else {
            el.classList.add("hidden");
          }
        });
      });
    });
    // Default to video tab
    if (tabs.length > 0) tabs[0].click();
  },

  selectFormat(formatId) {
    this.state.selectedFormatId = formatId;
    document.querySelectorAll(".format-option").forEach((el) => {
      const isSelected = el.dataset.formatId === formatId;
      el.classList.toggle("selected", isSelected);
      el.classList.toggle("bg-surface-container-high", isSelected);
      const radio = el.querySelector('input[type="radio"]');
      if (radio) radio.checked = isSelected;
      const circle = el.querySelector(".w-4.h-4");
      if (circle) {
        circle.classList.toggle("border-primary-fixed", isSelected);
        circle.classList.toggle("bg-primary-fixed", isSelected);
        circle.classList.toggle("border-outline-variant", !isSelected);
        circle.innerHTML = isSelected
          ? '<div class="w-1.5 h-1.5 rounded-full bg-on-primary-fixed"></div>'
          : "";
      }
    });
  },

  renderOptions(info) {
    const section = document.getElementById("options-section");
    section.classList.remove("hidden");
    const duration = info.duration || 0;
    this.state.trimEnd = duration;

    section.innerHTML = `
      <div class="bg-surface border border-outline-variant rounded-xl p-gutter mb-6">
        <div class="flex justify-between items-center mb-4">
          <label class="text-xs font-semibold text-on-surface-variant uppercase tracking-wider">Trim Video</label>
          <span id="trim-display" class="text-xs font-semibold text-primary-fixed">00:00 — ${this.formatTime(duration)}</span>
        </div>
        <div class="relative h-8 flex items-center">
          <div class="absolute inset-0 bg-surface-container-high h-1.5 rounded-full my-auto"></div>
          <div id="trim-range-fill" class="absolute left-0 right-0 bg-primary-fixed h-1.5 rounded-full my-auto"></div>
          <input id="trim-start" type="range" min="0" max="${duration}" value="0" step="1" class="absolute w-full h-1.5 bg-transparent appearance-none pointer-events-none z-10"/>
          <input id="trim-end" type="range" min="0" max="${duration}" value="${duration}" step="1" class="absolute w-full h-1.5 bg-transparent appearance-none pointer-events-none z-10"/>
        </div>
        <div class="flex justify-between mt-2">
          <div class="flex items-center gap-2">
            <label class="text-xs text-on-surface-variant">Start:</label>
            <input id="trim-start-input" type="text" value="00:00" class="w-16 bg-surface-container-high border border-outline-variant rounded px-2 py-1 text-xs text-on-surface text-center"/>
          </div>
          <div class="flex items-center gap-2">
            <label class="text-xs text-on-surface-variant">End:</label>
            <input id="trim-end-input" type="text" value="${this.formatTime(duration)}" class="w-16 bg-surface-container-high border border-outline-variant rounded px-2 py-1 text-xs text-on-surface text-center"/>
          </div>
        </div>
      </div>
    `;

    this.bindTrimEvents(duration);
  },

  bindTrimEvents(duration) {
    const startSlider = document.getElementById("trim-start");
    const endSlider = document.getElementById("trim-end");

    const style = document.createElement("style");
    style.textContent = `
      input[type="range"]::-webkit-slider-thumb {
        -webkit-appearance: none;
        appearance: none;
        width: 18px;
        height: 18px;
        background: #CCFF00;
        cursor: pointer;
        border-radius: 50%;
        border: 3px solid #121212;
        pointer-events: auto;
      }
      .format-option.selected {
        background: #2A2A2A;
      }
    `;
    document.head.appendChild(style);

    const update = () => {
      let s = parseFloat(startSlider.value);
      let e = parseFloat(endSlider.value);
      if (s > e) {
        if (this._lastMoved === "start") {
          e = s;
          endSlider.value = e;
        } else {
          s = e;
          startSlider.value = s;
        }
      }
      this.state.trimStart = s;
      this.state.trimEnd = e;
      const fill = document.getElementById("trim-range-fill");
      if (fill && duration > 0) {
        fill.style.left = `${(s / duration) * 100}%`;
        fill.style.right = `${((duration - e) / duration) * 100}%`;
      }
      document.getElementById("trim-display").textContent =
        `${this.formatTime(s)} — ${this.formatTime(e)}`;
      document.getElementById("trim-start-input").value = this.formatTime(s);
      document.getElementById("trim-end-input").value = this.formatTime(e);
    };

    startSlider.addEventListener("input", () => {
      this._lastMoved = "start";
      update();
    });
    endSlider.addEventListener("input", () => {
      this._lastMoved = "end";
      update();
    });

    const parseTime = (str) => {
      const parts = str.split(":").map(Number);
      if (parts.length === 2) return parts[0] * 60 + parts[1];
      if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
      return 0;
    };

    document.getElementById("trim-start-input").addEventListener("change", (e) => {
      const val = Math.min(parseTime(e.target.value), parseFloat(endSlider.value));
      startSlider.value = val;
      this._lastMoved = "start";
      update();
    });

    document.getElementById("trim-end-input").addEventListener("change", (e) => {
      const val = Math.max(parseTime(e.target.value), parseFloat(startSlider.value));
      endSlider.value = val;
      this._lastMoved = "end";
      update();
    });

    // Initialize fill
    if (duration > 0) {
      const fill = document.getElementById("trim-range-fill");
      if (fill) {
        fill.style.left = "0%";
        fill.style.right = "0%";
      }
    }
  },

  formatTime(seconds) {
    if (!seconds || isNaN(seconds)) return "00:00";
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  },

  async startDownload() {
    const formatId = this.state.selectedFormatId || "best";
    const options = {
      url: this.state.url,
      format_id: formatId,
      trim_start: this.state.trimStart > 0 ? this.state.trimStart : null,
      trim_end: this.state.trimEnd < this.state.info?.duration ? this.state.trimEnd : null,
    };

    try {
      const dl = await API.startDownload(options);
      this.addActiveDownload(dl.id);
    } catch (e) {
      alert(`Download failed: ${e.message}`);
    }
  },

  addActiveDownload(id) {
    const section = document.getElementById("active-downloads-section");
    const list = document.getElementById("active-downloads-list");
    section.classList.remove("hidden");

    const itemId = `dl-${id}`;
    const item = document.createElement("div");
    item.id = itemId;
    item.className = "bg-surface border border-outline-variant rounded-xl p-4";
    item.innerHTML = `
      <div class="flex items-center justify-between mb-2">
        <span class="text-xs font-semibold text-on-surface-variant">Downloading...</span>
        <button class="cancel-btn text-on-surface-variant hover:text-error transition-colors" data-id="${id}">
          <span class="material-symbols-outlined text-sm">close</span>
        </button>
      </div>
      <div class="w-full bg-surface-container-high rounded-full h-2 mb-2 overflow-hidden">
        <div class="progress-bar bg-primary-fixed h-full rounded-full transition-all duration-300" style="width: 0%"></div>
      </div>
      <div class="flex justify-between text-xs text-on-surface-variant">
        <span class="progress-speed">0 B/s</span>
        <span class="progress-eta">--:--</span>
      </div>
    `;
    list.prepend(item);

    item.querySelector(".cancel-btn").addEventListener("click", async () => {
      try {
        await API.cancelDownload(id);
      } catch {}
    });

    this.connectSSE(id, itemId);
  },

  connectSSE(id, itemId) {
    const token = API.token;
    const evtSource = new EventSource(`/api/downloads/${id}/progress?token=${token}`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    // SSE with GET doesn't support custom headers, so we pass token as query param
    // Actually, EventSource only supports GET and no custom headers
    // We'll need a different approach - let's use a workaround
    // For now, let's use fetch with the streaming API

    // Actually, we need to refactor to use fetch + ReadableStream for SSE
    this.connectSSEWithFetch(id, itemId);
  },

  async connectSSEWithFetch(id, itemId) {
    try {
      const response = await fetch(`/api/downloads/${id}/progress`, {
        headers: { Authorization: `Bearer ${API.token}` },
      });

      if (!response.ok) return;
      if (!response.body) return;

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      const read = async () => {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              const data = JSON.parse(line.slice(6));
              this.updateDownloadItem(id, itemId, data);
            }
          }
        }
      };

      read().catch(() => {});
    } catch {}
  },

  updateDownloadItem(id, itemId, data) {
    const item = document.getElementById(itemId);
    if (!item) return;

    const bar = item.querySelector(".progress-bar");
    const speed = item.querySelector(".progress-speed");
    const eta = item.querySelector(".progress-eta");
    const status = item.querySelector(":scope > div:first-child > span:first-child");

    if (!bar) return;

    switch (data.type) {
      case "progress":
        bar.style.width = `${(data.progress || 0) * 100}%`;
        if (speed) speed.textContent = data.speed ? this.formatSpeed(data.speed) : "0 B/s";
        if (eta) eta.textContent = data.eta ? this.formatEta(data.eta) : "--:--";
        break;
      case "processing":
        if (status) status.textContent = "Processing...";
        bar.style.width = "100%";
        if (speed) speed.textContent = "";
        if (eta) eta.textContent = "";
        break;
      case "completed":
        if (status) status.textContent = "Completed";
        bar.style.width = "100%";
        bar.classList.add("bg-secondary");
        if (speed) speed.textContent = "Done";
        if (eta) eta.textContent = "";
        setTimeout(() => item?.classList.add("opacity-50"), 2000);
        break;
      case "failed":
        if (status) status.textContent = `Failed: ${data.error || ""}`;
        bar.classList.add("bg-error");
        if (speed) speed.textContent = "";
        if (eta) eta.textContent = "";
        break;
      case "cancelled":
        if (status) status.textContent = "Cancelled";
        bar.classList.add("bg-outline-variant");
        if (speed) speed.textContent = "";
        if (eta) eta.textContent = "";
        break;
    }
  },

  formatSpeed(bytesPerSec) {
    if (!bytesPerSec || bytesPerSec <= 0) return "0 B/s";
    const units = ["B/s", "KB/s", "MB/s", "GB/s"];
    let i = 0;
    let speed = bytesPerSec;
    while (speed >= 1024 && i < units.length - 1) {
      speed /= 1024;
      i++;
    }
    return `${speed.toFixed(1)} ${units[i]}`;
  },

  formatEta(seconds) {
    if (!seconds || seconds <= 0) return "--:--";
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  },
};
