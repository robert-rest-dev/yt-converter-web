const HistoryView = {
  filter: "",

  async render(container) {
    container.innerHTML = `
      <section class="mt-8 mb-6">
        <h2 class="text-4xl font-black text-on-surface mb-2 tracking-tight">History</h2>
        <p class="text-base text-on-surface-variant">Your download history</p>
      </section>

      <div class="flex items-center gap-2 mb-6">
        <button class="filter-btn px-4 py-1.5 rounded-lg text-xs font-semibold transition-all bg-surface border border-primary-fixed text-primary-fixed" data-filter="">All</button>
        <button class="filter-btn px-4 py-1.5 rounded-lg text-xs font-semibold transition-all text-on-surface-variant hover:text-on-surface" data-filter="completed">Completed</button>
        <button class="filter-btn px-4 py-1.5 rounded-lg text-xs font-semibold transition-all text-on-surface-variant hover:text-on-surface" data-filter="failed">Failed</button>
        <button class="filter-btn px-4 py-1.5 rounded-lg text-xs font-semibold transition-all text-on-surface-variant hover:text-on-surface" data-filter="cancelled">Cancelled</button>
        <button id="clear-all-btn" class="ml-auto text-on-surface-variant hover:text-error transition-colors" title="Clear all history">
          <span class="material-symbols-outlined">delete_sweep</span>
        </button>
      </div>

      <div id="history-list" class="flex flex-col gap-3">
        <div class="flex items-center justify-center h-32 text-on-surface-variant text-sm">Loading...</div>
      </div>
    `;

    this.bindEvents();
    await this.load();
  },

  bindEvents() {
    document.querySelectorAll(".filter-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        document.querySelectorAll(".filter-btn").forEach((b) => {
          b.classList.remove("bg-surface", "border", "border-primary-fixed", "text-primary-fixed");
          b.classList.add("text-on-surface-variant");
        });
        btn.classList.add("bg-surface", "border", "border-primary-fixed", "text-primary-fixed");
        btn.classList.remove("text-on-surface-variant");
        this.filter = btn.dataset.filter;
        await this.load();
      });
    });

    document.getElementById("clear-all-btn").addEventListener("click", async () => {
      if (!confirm("Clear all download history?")) return;
      try {
        await API.clearDownloads();
        await this.load();
      } catch (e) {
        alert(e.message);
      }
    });
  },

  async load() {
    const list = document.getElementById("history-list");
    list.innerHTML = `<div class="flex items-center justify-center h-32"><div class="animate-spin rounded-full h-6 w-6 border-2 border-primary-fixed border-t-transparent"></div></div>`;

    try {
      const status = this.filter || null;
      const downloads = await API.getDownloads(status, 100);

      if (downloads.length === 0) {
        list.innerHTML = `
          <div class="bg-surface border border-outline-variant rounded-xl p-8 text-center">
            <span class="material-symbols-outlined text-4xl text-on-surface-variant mb-2" style="font-variation-settings: 'FILL' 1;">history</span>
            <p class="text-sm text-on-surface-variant">No downloads yet</p>
          </div>`;
        return;
      }

      list.innerHTML = downloads
        .map(
          (d) => `
        <div class="bg-surface border border-outline-variant rounded-xl p-4 download-item" data-id="${d.id}">
          <div class="flex items-start justify-between gap-3">
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-2 mb-1">
                <span class="status-dot w-2 h-2 rounded-full flex-shrink-0 ${this.statusColor(d.status)}"></span>
                <span class="text-xs font-semibold uppercase ${this.statusTextColor(d.status)}">${d.status}</span>
              </div>
              <p class="text-sm font-medium text-on-surface truncate">${d.title || d.url || "Unknown"}</p>
              <div class="flex flex-wrap gap-x-3 gap-y-0.5 mt-1">
                <span class="text-xs text-on-surface-variant">${d.file_name || "-"}</span>
                ${d.file_size ? `<span class="text-xs text-on-surface-variant">${this.formatSize(d.file_size)}</span>` : ""}
                <span class="text-xs text-on-surface-variant">${this.formatDate(d.created_at)}</span>
              </div>
            </div>
            <div class="flex items-center gap-1 flex-shrink-0">
              ${d.file_name ? `<button class="download-file-btn p-1.5 text-on-surface-variant hover:text-primary-fixed transition-colors" data-path="${d.file_path || d.file_name}" title="Download file">
                <span class="material-symbols-outlined text-sm">download</span>
              </button>` : ""}
              <button class="delete-item-btn p-1.5 text-on-surface-variant hover:text-error transition-colors" data-id="${d.id}" title="Delete from history">
                <span class="material-symbols-outlined text-sm">delete</span>
              </button>
            </div>
          </div>
        </div>`
        )
        .join("");

      this.bindItemEvents();
    } catch (e) {
      list.innerHTML = `<div class="text-error text-sm text-center py-8">${e.message}</div>`;
    }
  },

  bindItemEvents() {
    document.querySelectorAll(".delete-item-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.id;
        if (!confirm("Remove this download from history?")) return;
        try {
          await API.deleteDownload(id);
          btn.closest(".download-item")?.remove();
        } catch (e) {
          alert(e.message);
        }
      });
    });

    document.querySelectorAll(".download-file-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const path = btn.dataset.path;
        try {
          await API.downloadFile(path);
        } catch (e) {
          alert(e.message);
        }
      });
    });
  },

  statusColor(status) {
    const colors = {
      completed: "bg-secondary",
      failed: "bg-error",
      cancelled: "bg-outline-variant",
      downloading: "bg-primary-fixed",
      queued: "bg-on-surface-variant",
      processing: "bg-primary-fixed-dim",
    };
    return colors[status] || "bg-on-surface-variant";
  },

  statusTextColor(status) {
    const colors = {
      completed: "text-secondary",
      failed: "text-error",
      cancelled: "text-on-surface-variant",
    };
    return colors[status] || "text-primary-fixed";
  },

  formatSize(bytes) {
    if (!bytes) return "";
    const units = ["B", "KB", "MB", "GB"];
    let i = 0;
    let size = bytes;
    while (size >= 1024 && i < units.length - 1) {
      size /= 1024;
      i++;
    }
    return `${size.toFixed(1)} ${units[i]}`;
  },

  formatDate(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    return d.toLocaleDateString() + " " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  },
};
