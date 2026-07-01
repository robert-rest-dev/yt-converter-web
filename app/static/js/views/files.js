const FilesView = {
  currentPath: "",

  async render(container) {
    container.innerHTML = `
      <section class="mt-8 mb-6">
        <h2 class="text-4xl font-black text-on-surface mb-2 tracking-tight">Files</h2>
        <p class="text-base text-on-surface-variant">Downloaded media files</p>
      </section>

      <div id="files-breadcrumb" class="flex items-center justify-between gap-1 text-sm text-on-surface-variant mb-4">
        <div class="flex items-center gap-1"></div>
        <button id="delete-all-btn" class="px-3 py-1.5 rounded-lg text-xs font-semibold text-error hover:bg-error/10 transition-colors hidden" title="Delete all files">
          <span class="material-symbols-outlined text-sm mr-1">delete_sweep</span> Delete All
        </button>
      </div>

      <div id="files-list" class="flex flex-col gap-1">
        <div class="flex items-center justify-center h-32">
          <div class="animate-spin rounded-full h-6 w-6 border-2 border-primary-fixed border-t-transparent"></div>
        </div>
      </div>
    `;

    await this.load("");
  },

  async load(path) {
    this.currentPath = path;
    const list = document.getElementById("files-list");
    list.innerHTML = `<div class="flex items-center justify-center h-32"><div class="animate-spin rounded-full h-6 w-6 border-2 border-primary-fixed border-t-transparent"></div></div>`;

    try {
      const items = await API.getFiles(path);
      this.renderBreadcrumb(path);
      this.renderItems(items);
      
      // Show/hide delete all button based on whether there are files
      const deleteAllBtn = document.getElementById("delete-all-btn");
      if (deleteAllBtn) {
        if (items.length > 0) {
          deleteAllBtn.classList.remove("hidden");
        } else {
          deleteAllBtn.classList.add("hidden");
        }
      }
    } catch (e) {
      list.innerHTML = `<div class="text-error text-sm text-center py-8">${e.message}</div>`;
    }
  },

  renderBreadcrumb(path) {
    const el = document.getElementById("files-breadcrumb");
    if (!path) {
      el.innerHTML = `<span class="text-primary-fixed font-medium">/downloads</span>`;
      return;
    }
    const parts = path.split("/");
    let acc = "";
    el.innerHTML =
      `<button class="breadcrumb-link hover:text-primary-fixed transition-colors" data-path="">/downloads</button>` +
      parts
        .map((p) => {
          acc += (acc ? "/" : "") + p;
          return `<span class="mx-1">/</span><button class="breadcrumb-link hover:text-primary-fixed transition-colors" data-path="${acc}">${p}</button>`;
        })
        .join("") +
      `<span class="mx-1">/</span>`;

    document.querySelectorAll(".breadcrumb-link").forEach((btn) => {
      btn.addEventListener("click", () => this.load(btn.dataset.path));
    });
  },

  renderItems(items) {
    const list = document.getElementById("files-list");

    if (items.length === 0) {
      list.innerHTML = `
        <div class="bg-surface border border-outline-variant rounded-xl p-8 text-center">
          <span class="material-symbols-outlined text-4xl text-on-surface-variant mb-2" style="font-variation-settings: 'FILL' 1;">folder_off</span>
          <p class="text-sm text-on-surface-variant">No files yet</p>
        </div>`;
      return;
    }

    list.innerHTML = items
      .map(
        (item, i) => `
      <div class="flex items-center gap-3 p-3 rounded-lg hover:bg-surface-container-high transition-colors ${i === 0 ? "" : "border-t border-outline-variant/30"}">
        <span class="material-symbols-outlined text-on-surface-variant ${item.is_dir ? "" : "text-primary-fixed-dim"}" style="font-variation-settings: 'FILL' 1;">
          ${item.is_dir ? "folder" : this.fileIcon(item.name)}
        </span>
        <div class="flex-1 min-w-0">
          <button class="file-link text-sm text-on-surface truncate block w-full text-left hover:text-primary-fixed transition-colors ${item.is_dir ? "font-medium" : ""}" data-path="${item.path}" ${item.is_dir ? "" : "disabled"}>
            ${item.name}
          </button>
          <div class="flex gap-3 text-xs text-on-surface-variant">
            ${!item.is_dir ? `<span>${this.formatSize(item.size)}</span>` : ""}
            <span>${this.formatDate(item.modified)}</span>
          </div>
        </div>
        ${!item.is_dir ? `
          <div class="flex items-center gap-1">
            <button class="download-file-btn p-1.5 text-on-surface-variant hover:text-primary-fixed transition-colors" data-path="${item.path}" title="Download">
              <span class="material-symbols-outlined text-sm">download</span>
            </button>
            <button class="delete-file-btn p-1.5 text-on-surface-variant hover:text-error transition-colors" data-path="${item.path}" title="Delete">
              <span class="material-symbols-outlined text-sm">delete</span>
            </button>
          </div>
        ` : ""}
      </div>`
      )
      .join("");

    document.querySelectorAll(".file-link[data-path]").forEach((btn) => {
      btn.addEventListener("click", () => this.load(btn.dataset.path));
    });

    document.querySelectorAll(".download-file-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await API.downloadFile(btn.dataset.path);
        } catch (e) {
          alert(e.message);
        }
      });
    });

    // Delete All handler
    const deleteAllBtn = document.getElementById("delete-all-btn");
    if (deleteAllBtn) {
      deleteAllBtn.addEventListener("click", async () => {
        if (!confirm("Are you sure you want to delete ALL files in this directory? This action cannot be undone.")) {
          return;
        }
        try {
          await API.deleteAllFiles();
          await this.load(this.currentPath);
        } catch (e) {
          alert(e.message);
        }
      });
    }
  },

  fileIcon(name) {
    const ext = name.split(".").pop()?.toLowerCase();
    const icons = {
      mp4: "movie",
      mkv: "movie",
      webm: "movie",
      avi: "movie",
      mp3: "music_note",
      flac: "music_note",
      aac: "music_note",
      ogg: "music_note",
      wav: "music_note",
      m4a: "music_note",
      jpg: "image",
      jpeg: "image",
      png: "image",
      webp: "image",
      srt: "subtitles",
      vtt: "subtitles",
      json: "description",
    };
    return icons[ext] || "insert_drive_file";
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

  formatDate(ts) {
    if (!ts) return "";
    const d = new Date(ts * 1000);
    return d.toLocaleDateString() + " " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  },
};
