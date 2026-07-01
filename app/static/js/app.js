const APP = {
  currentView: "home",
  views: {},

  async init() {
    API.init();
    if (API.token) {
      try {
        await API.verify();
        this.showApp();
        return;
      } catch {
        API.setToken(null);
      }
    }
    this.showLogin();
  },

  showLogin() {
    document.getElementById("login-screen").classList.remove("hidden");
    document.getElementById("app").classList.add("hidden");
    document.getElementById("login-error").classList.add("hidden");
  },

  showApp() {
    document.getElementById("login-screen").classList.add("hidden");
    document.getElementById("app").classList.remove("hidden");
    this.navigate("home");
  },

  showError(msg) {
    const el = document.getElementById("login-error");
    el.textContent = msg;
    el.classList.remove("hidden");
  },

  registerView(name, view) {
    this.views[name] = view;
  },

  async navigate(view) {
    this.currentView = view;
    document.querySelectorAll(".nav-item").forEach((el) => {
      el.classList.toggle("nav-active", el.dataset.view === view);
    });
    const main = document.getElementById("main-content");
    main.innerHTML = `<div class="flex items-center justify-center h-64"><div class="animate-pulse text-on-surface-variant">Loading...</div></div>`;

    if (this.views[view]) {
      try {
        await this.views[view].render(main);
      } catch (e) {
        main.innerHTML = `
          <div class="flex items-center justify-center h-64">
            <div class="text-error text-sm">Error: ${e.message}</div>
          </div>`;
      }
    }
  },
};

document.addEventListener("DOMContentLoaded", () => {
  APP.init();

  document.getElementById("login-btn").addEventListener("click", async () => {
    const username = document.getElementById("login-username").value;
    const password = document.getElementById("login-password").value;
    try {
      const data = await API.login(username, password);
      API.setToken(data.access_token);
      APP.showApp();
    } catch (e) {
      APP.showError(e.message || "Login failed");
    }
  });

  document.querySelectorAll(".nav-item").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      APP.navigate(el.dataset.view);
    });
  });

  document.getElementById("login-username").addEventListener("keydown", (e) => {
    if (e.key === "Enter") document.getElementById("login-password").focus();
  });
  document.getElementById("login-password").addEventListener("keydown", (e) => {
    if (e.key === "Enter") document.getElementById("login-btn").click();
  });

  // Register views
  APP.registerView("home", HomeView);
  APP.registerView("history", HistoryView);
  APP.registerView("settings", SettingsView);
  APP.registerView("files", FilesView);
});
