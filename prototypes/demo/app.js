/* Unified Demo shell — presentation controller for the two existing apps.
   The apps themselves are untouched; they run in same-origin iframes and
   keep sharing their DemoStore data (localStorage + BroadcastChannel). */
(function () {
  "use strict";

  var STORAGE_KEY = "plm.demo.marketplace.v1";
  var SESSION_KEY = "plm.demo.mobile.session";

  var shell = document.getElementById("demo-shell");
  var stages = {
    borrower: document.querySelector('[data-stage="borrower"]'),
    admin: document.querySelector('[data-stage="admin"]')
  };
  var frames = {
    borrower: document.getElementById("frame-borrower"),
    admin: document.getElementById("frame-admin")
  };
  var switchButtons = Array.prototype.slice.call(document.querySelectorAll("[data-app]"));
  var fullscreenBtn = document.getElementById("toggle-fullscreen");
  var resetBtn = document.getElementById("reset-demo");
  var activeApp = "borrower";

  var ICONS = {
    fullscreen: '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
    exit: '<path d="M8 3v3a2 2 0 0 1-2 2H3"/><path d="M21 8h-3a2 2 0 0 1-2-2V3"/><path d="M3 16h3a2 2 0 0 1 2 2v3"/><path d="M16 21v-3a2 2 0 0 1 2-2h3"/>'
  };
  function actionIcon(name) {
    return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[name] + "</svg>";
  }

  var toastTimer = null;
  function toast(message, kind) {
    var el = document.getElementById("demo-toast");
    el.textContent = message;
    el.className = "demo-toast" + (kind ? " toast--" + kind : "");
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 4200);
  }

  /* ---------- app switching ---------- */
  function setApp(name) {
    if (!stages[name]) name = "borrower";
    activeApp = name;
    Object.keys(stages).forEach(function (key) {
      stages[key].hidden = key !== name;
    });
    switchButtons.forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(btn.dataset.app === name));
    });
    try {
      history.replaceState(null, "", "#" + name);
    } catch (e) {
      /* file:// can restrict history; the demo still works */
    }
  }
  switchButtons.forEach(function (btn) {
    btn.addEventListener("click", function () { setApp(btn.dataset.app); });
  });
  var initial = (location.hash || "").replace("#", "");
  setApp(initial === "admin" ? "admin" : "borrower");

  /* ---------- loading / error states ---------- */
  Object.keys(frames).forEach(function (key) {
    var frame = frames[key];
    var loadState = document.getElementById("load-" + key);
    var loaded = false;
    frame.addEventListener("load", function () {
      loaded = true;
      if (loadState) loadState.hidden = true;
    });
    setTimeout(function () {
      if (loaded || !loadState || loadState.hidden) return;
      loadState.innerHTML = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4M12 17h.01"/></svg>'
        + "<span>The app did not finish loading.</span>"
        + '<a href="../' + (key === "borrower" ? "mobile-demo" : "admin-portal") + '/index.html" target="_blank" rel="noreferrer">Open it directly</a>';
    }, 12000);
  });

  /* ---------- reset shared demo data ---------- */
  function resetDemo() {
    if (!window.confirm("Reset all shared demo data?\n\nThis restores the original sample borrowers, products, applications and transactions in BOTH apps. Nothing outside this demo is touched.")) return;
    var storeReset = false;
    try {
      var win = frames.borrower.contentWindow;
      if (win && win.DemoStore && typeof win.DemoStore.reset === "function") {
        win.DemoStore.reset();
        storeReset = true;
      }
    } catch (e) {
      /* cross-origin (possible on file://) — fall back to storage */
    }
    if (!storeReset) {
      try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* storage unavailable */ }
    }
    try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* storage unavailable */ }
    Object.keys(frames).forEach(function (key) {
      try {
        frames[key].contentWindow.location.reload();
      } catch (e) {
        frames[key].src = frames[key].src;
      }
    });
    toast("Demo data reset to the original sample dataset.", "good");
  }
  resetBtn.addEventListener("click", resetDemo);

  /* ---------- fullscreen presentation mode ---------- */
  var presenting = false;
  function inFullscreen() {
    return document.fullscreenElement === shell;
  }
  function updateFullscreenUi() {
    shell.classList.toggle("is-presenting", presenting);
    fullscreenBtn.setAttribute("aria-pressed", String(presenting));
    fullscreenBtn.setAttribute("title", presenting ? "Exit presentation mode" : "Fullscreen presentation");
    fullscreenBtn.innerHTML = actionIcon(presenting ? "exit" : "fullscreen")
      + '<span class="action-text">' + (presenting ? "Exit" : "Fullscreen") + "</span>";
  }
  function setPresenting(on) {
    presenting = on;
    if (on && !inFullscreen() && shell.requestFullscreen) {
      try {
        var request = shell.requestFullscreen();
        if (request && request.catch) request.catch(function () { /* CSS presentation mode still applies */ });
      } catch (e) { /* CSS presentation mode still applies */ }
    } else if (!on && inFullscreen()) {
      try { document.exitFullscreen(); } catch (e) { /* ignore */ }
    }
    updateFullscreenUi();
  }
  fullscreenBtn.addEventListener("click", function () { setPresenting(!presenting); });
  document.addEventListener("fullscreenchange", function () {
    // Leaving browser fullscreen (e.g. with Esc) also leaves presentation mode.
    if (!document.fullscreenElement && presenting) presenting = false;
    updateFullscreenUi();
  });
  updateFullscreenUi();

  /* ---------- keyboard shortcuts (when focus is on the presentation bar) ---------- */
  document.addEventListener("keydown", function (event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    var target = event.target;
    if (target && target.closest && target.closest("input, textarea, select, [contenteditable]")) return;
    if (event.key === "1") { setApp("borrower"); }
    else if (event.key === "2") { setApp("admin"); }
    else if (event.key === "f" || event.key === "F") { event.preventDefault(); setPresenting(!presenting); }
    else if (event.key === "r" || event.key === "R") { event.preventDefault(); resetDemo(); }
  });
})();
