const API = {
  token: null,

  init() {
    this.token = localStorage.getItem("token");
  },

  setToken(token) {
    this.token = token;
    if (token) {
      localStorage.setItem("token", token);
    } else {
      localStorage.removeItem("token");
    }
  },

  async request(method, path, body) {
    const opts = {
      method,
      headers: { "Content-Type": "application/json" },
    };
    if (this.token) {
      opts.headers["Authorization"] = `Bearer ${this.token}`;
    }
    if (body) {
      opts.body = JSON.stringify(body);
    }
    const res = await fetch(path, opts);
    if (res.status === 401) {
      this.setToken(null);
      window.location.reload();
      throw new Error("Unauthorized");
    }
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || `HTTP ${res.status}`);
    }
    return res.json();
  },

  login(username, password) {
    return this.request("POST", "/api/auth/login", { username, password });
  },

  verify() {
    return this.request("GET", "/api/auth/verify");
  },

  getFormats(url) {
    return this.request("GET", `/api/formats?url=${encodeURIComponent(url)}`);
  },

  startDownload(data) {
    return this.request("POST", "/api/downloads", data);
  },

  getDownloads(status, limit = 50, offset = 0) {
    let path = `/api/downloads?limit=${limit}&offset=${offset}`;
    if (status) path += `&status=${status}`;
    return this.request("GET", path);
  },

  getDownload(id) {
    return this.request("GET", `/api/downloads/${id}`);
  },

  cancelDownload(id) {
    return this.request("POST", `/api/downloads/${id}/cancel`);
  },

  deleteDownload(id) {
    return this.request("DELETE", `/api/downloads/${id}`);
  },

  clearDownloads() {
    return this.request("DELETE", `/api/downloads`);
  },

  getFiles(path = "") {
    const q = path ? `?path=${encodeURIComponent(path)}` : "";
    return this.request("GET", `/api/files${q}`);
  },

  async downloadFile(path) {
    const url = `/api/files/download?path=${encodeURIComponent(path)}`;
    const opts = {
      headers: { "Authorization": `Bearer ${this.token}` },
    };
    const res = await fetch(url, opts);
    if (!res.ok) throw new Error("Failed to download file");
    const blob = await res.blob();
    const blobUrl = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = path.split("/").pop() || "download";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(blobUrl);
  },


  deleteFile(path) {
    return this.request("DELETE", `/api/files?path=${encodeURIComponent(path)}`);
  },

  deleteAllFiles() {
    return this.request("DELETE", "/api/files/all");
  },

  getSettings() {
    return this.request("GET", "/api/settings");
  },

  updateSettings(data) {
    return this.request("PUT", "/api/settings", data);
  },
};
