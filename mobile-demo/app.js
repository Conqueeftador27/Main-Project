/* Marketplace Lending (SAMPLE) — phone-framed borrower prototype.
   Connected demo: this app reads and writes the shared DemoStore
   (../shared/demo-store.js), the same data source as the admin portal.
   Simulated only: no real accounts, no real money, no payment gateways.
   All rates/fees/amounts are SAMPLE placeholders. */
(function () {
  "use strict";

  var Store = window.DemoStore;
  var SESSION_KEY = "plm.demo.mobile.session";

  /* ---------- helpers ---------- */
  var peso = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", minimumFractionDigits: 2 });
  function fmt(n) { return peso.format(Math.round((Number(n) || 0) * 100) / 100); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function fmtDate(d) { var x = d instanceof Date ? d : new Date(d); if (isNaN(x)) return "—"; return String(x.getDate()).padStart(2, "0") + " " + MONTHS[x.getMonth()] + " " + x.getFullYear(); }
  function fmtDateTime(d) { var x = new Date(d); if (isNaN(x)) return "—"; return fmtDate(x) + " · " + String(x.getHours()).padStart(2, "0") + ":" + String(x.getMinutes()).padStart(2, "0"); }
  function addMonths(m) { var d = new Date(); d.setMonth(d.getMonth() + m); return d; }
  function titleCase(v) { return String(v || "").replace(/_/g, " ").replace(/\b\w/g, function (c) { return c.toUpperCase(); }); }
  function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }

  /* ---------- session ---------- */
  function readSession() { try { return localStorage.getItem(SESSION_KEY) || null; } catch (e) { return null; } }
  var sessionId = readSession();
  function setSession(id) { sessionId = id; try { localStorage.setItem(SESSION_KEY, id); } catch (e) { /* storage unavailable */ } }
  function clearSession() { sessionId = null; try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* storage unavailable */ } }
  function me() { return sessionId ? Store.getBorrower(sessionId) : null; }

  /* ---------- shared data getters (single source of truth) ---------- */
  function activeCash() { return Store.listCashProducts({ activeOnly: true }); }
  function allCash() { return Store.listCashProducts(); }
  function cashById(id) { return allCash().filter(function (p) { return p.id === id; })[0] || null; }
  function activeItems() { return Store.listItemProducts({ activeOnly: true }); }
  function allItems() { return Store.listItemProducts(); }
  function itemById(id) { return allItems().filter(function (i) { return i.id === id; })[0] || null; }
  function myApps() { var b = me(); return b ? Store.listApplications({ borrowerId: b.id }) : []; }
  function appById(id) { return id ? Store.getApplication(id) : null; }
  function currentApp() { return appById(S.lastAppId) || myApps()[0] || null; }
  function myTxs() { var b = me(); return b ? Store.listTransactions({ borrowerId: b.id }) : []; }
  function unread() { var b = me(); return b ? Store.unreadCount("borrower", b.id) : 0; }
  function releasedApps() { return myApps().filter(function (a) { return a.status === "released"; }); }

  var APP_STATUS_LABEL = {
    draft: "Draft", submitted: "Submitted", under_review: "Under review",
    additional_documents: "Additional documents required", approved: "Approved",
    rejected: "Rejected", cancelled: "Cancelled", released: "Released"
  };
  function appStatusTone(status) {
    if (status === "approved" || status === "released") return "good";
    if (status === "rejected" || status === "cancelled") return "bad";
    if (status === "additional_documents") return "warn";
    return "warn";
  }
  function statusPill(status) {
    return '<span class="pill ' + appStatusTone(status) + '"><span class="dot"></span>' + esc(APP_STATUS_LABEL[status] || titleCase(status)) + "</span>";
  }

  /* ---------- icons (inline SVG, stroke style — no emojis) ---------- */
  var P = {
    back: '<path d="m15 18-6-6 6-6"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
    home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    wallet: '<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>',
    banknote: '<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
    phone: '<rect width="14" height="20" x="5" y="2" rx="2"/><path d="M12 18h.01"/>',
    laptop: '<path d="M20 16V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9m16 0H4m16 0 1.28 2.55a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45L4 16"/>',
    tv: '<path d="m3 7 9-5 9 5"/><path d="M5 7v13h14V7"/><path d="M9 21h6"/>',
    fridge: '<rect width="16" height="20" x="4" y="2" rx="2"/><path d="M4 10h16M10 6v3M10 14v3"/>',
    washer: '<rect width="16" height="20" x="4" y="2" rx="2"/><circle cx="12" cy="13" r="4"/><path d="M7 5h.01M11 5h2"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    msg: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18h-5"/><path d="M15 8h4l3 5v4a1 1 0 0 1-1 1h-2"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
    receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 7h8M8 11h8M8 15h5"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M8 13h8M8 17h5"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5M12 3v12"/>',
    chevR: '<path d="m9 18 6-6-6-6"/>',
    cart: '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
    grid: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
    audio: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    wind: '<path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2"/><path d="M9.6 4.6A2 2 0 1 1 11 8H2"/><path d="M12.6 19.4A2 2 0 1 0 14 16H2"/>',
    oven: '<rect width="18" height="14" x="3" y="5" rx="2"/><path d="M7 5v14M17 9h.01M17 13h.01"/>',
    pot: '<path d="M5 12h14a7 7 0 0 1-7 7 7 7 0 0 1-7-7Z"/><path d="M3 12h18M12 8c0-2.5 0-3.5 2-4.5"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>'
  };
  function icon(name, cls) {
    return '<svg class="' + (cls || "") + '" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || P.info) + "</svg>";
  }

  /* ---------- state (UI-only; records live in DemoStore) ---------- */
  var S = {
    route: "welcome", params: {},
    otpAttempts: 0, otpLocked: false,
    pendingRegistration: null,
    regError: "",
    regDraft: { name: "Ana Lim", phone: "0917 555 0200", email: "ana@example.com" },
    profileBack: "otp",
    calc: { productId: null, amount: null, months: null },
    itemCalc: { itemId: null, months: 12 },
    apply: { type: "Salaried", income: "", purpose: "Emergency expenses", account: "GCash · ··0142" },
    formError: "",
    catalogCat: "All",
    payChannel: "GCash",
    payAppId: null,
    paying: false,
    lastAppId: null,
    lastTxnId: null,
    ticketSent: false
  };
  var appEl = document.getElementById("app");
  var tabEl = document.getElementById("tabbar");

  function sampleTag(short) { return '<span class="sample-tag">' + icon("alert") + (short ? "Sample demo" : "Sample — not a real offer") + "</span>"; }

  /* ---------- shared fragments ---------- */
  function appbar(title, backRoute, rightHtml) {
    return '<div class="appbar">' +
      (backRoute ? '<button type="button" class="icon-btn" data-nav="' + backRoute + '" aria-label="Go back">' + icon("back") + "</button>" : "") +
      "<h1 data-focus tabindex=\"-1\">" + esc(title) + "</h1>" +
      '<span class="spacer"></span>' + (rightHtml || "") + "</div>";
  }
  function backAppbar(title, backRoute) {
    return '<div class="appbar"><button type="button" class="icon-btn" data-nav="' + backRoute + '" aria-label="Go back">' + icon("back") + "</button><h1 data-focus tabindex=\"-1\">" + esc(title) + "</h1></div>";
  }
  function kvRows(rows) {
    return '<dl class="kv">' + rows.map(function (r) {
      var cls = r[2] ? ' class="' + r[2] + '"' : "";
      return "<div class=\"row\"" + cls + "><dt>" + r[0] + "</dt><dd>" + r[1] + "</dd></div>";
    }).join("") + "</dl>";
  }
  function stepper(step, total, label) {
    var pct = Math.round((step / total) * 100);
    return '<div class="stepper" role="progressbar" aria-valuemin="1" aria-valuemax="' + total + '" aria-valuenow="' + step + '" aria-label="' + esc(label) + '"><span>Step ' + step + " of " + total + '</span><span class="track"><div style="width:' + pct + '%"></div></span></div>';
  }
  function alertBox(kind, html) {
    var ic = kind === "good" ? "check" : kind === "bad" ? "x" : kind === "warn" ? "alert" : "info";
    return '<div class="alert ' + kind + '" role="status">' + icon(ic) + "<p>" + html + "</p></div>";
  }
  function statusTimeline(steps) {
    return '<ol class="timeline">' + steps.map(function (s) {
      var stateName = s[1];
      return '<li class="' + (stateName === "done" ? "done" : "") + '"><span class="node">' + (stateName === "done" ? icon("check") : icon("clock")) + '</span><span class="body"><strong>' + esc(s[0]) + '</strong><span>' + esc(s[2] || "") + "</span></span>" + (stateName === "current" ? '<span class="pill warn" style="margin-left:auto"><span class="dot"></span>Now</span>' : "") + "</li>";
    }).join("") + "</ol>";
  }
  function emptyCard(title, text, action) {
    return '<div class="card" style="text-align:center;display:grid;gap:.5rem;justify-items:center"><h3 style="margin:0">' + esc(title) + '</h3><p class="small" style="margin:0">' + esc(text) + "</p>" + (action || "") + "</div>";
  }
  function accountBlocked() { var b = me(); return !!b && b.status !== "active"; }
  function blockedNotice() {
    var b = me();
    return alertBox("warn", "Your account is <strong>" + esc(b ? b.status : "inactive") + "</strong>. You cannot submit new applications or payments until an admin reactivates it.");
  }
  function scheduleHtml(c, paidCount) {
    var rows = "", paidSoFar = 0;
    for (var i = 0; i < c.months; i++) {
      var amt = i === c.months - 1 ? c.total - paidSoFar : c.monthly;
      paidSoFar += amt;
      var st = i < (paidCount || 0)
        ? '<span class="pill good"><span class="dot"></span>Paid</span>'
        : (i === (paidCount || 0) ? '<span class="pill warn"><span class="dot"></span>Due ' + fmtDate(addMonths(i + 1)) + "</span>" : '<span class="pill">Upcoming</span>');
      rows += '<div class="schedule-row"><span>Payment ' + (i + 1) + ' <span class="when">· ' + fmtDate(addMonths(i + 1)) + '</span></span><span class="money">' + fmt(amt) + " " + st + "</span></div>";
    }
    return rows;
  }
  function appScheduleHtml(app) {
    if (!app || !app.schedule) return '<p class="small">No schedule yet.</p>';
    return app.schedule.map(function (row) {
      var pillHtml = row.status === "paid"
        ? '<span class="pill good"><span class="dot"></span>Paid</span>'
        : row.status === "overdue"
          ? '<span class="pill bad"><span class="dot"></span>Overdue</span>'
          : row.status === "partial"
            ? '<span class="pill warn"><span class="dot"></span>Partial</span>'
            : '<span class="pill">Upcoming</span>';
      return '<div class="schedule-row"><span>Payment ' + row.n + ' <span class="when">· ' + fmtDate(row.dueDate) + "</span></span><span class=\"money\">" + fmt(row.amount) + " " + pillHtml + "</span></div>";
    }).join("");
  }

  /* ---------- item illustrations (drawn in code) ---------- */
  function itemArt(id) {
    var ink = "#2b1b16", green = "#70161b", mid = "#8f1d22", amber = "#c19a2e", screen = "#f8eed3", pale = "#e3d3ae";
    var inner = "";
    if (id === "phone") {
      inner = '<rect x="95" y="10" width="52" height="130" rx="12" fill="' + green + '"/>' +
        '<rect x="102" y="24" width="38" height="88" rx="4" fill="' + screen + '"/>' +
        '<rect x="109" y="78" width="7" height="20" fill="' + mid + '"/><rect x="119" y="66" width="7" height="32" fill="' + mid + '"/><rect x="129" y="54" width="7" height="44" fill="' + amber + '"/>' +
        '<circle cx="121" cy="126" r="5" fill="none" stroke="' + screen + '" stroke-width="2"/>';
    } else if (id === "fridge") {
      inner = '<rect x="88" y="8" width="66" height="134" rx="8" fill="' + pale + '" stroke="' + ink + '" stroke-width="2"/>' +
        '<path d="M88 58h66" stroke="' + ink + '" stroke-width="2"/>' +
        '<path d="M142 38v14M142 72v24" stroke="' + ink + '" stroke-width="3" stroke-linecap="round"/>' +
        '<circle cx="104" cy="82" r="4" fill="' + amber + '"/><circle cx="118" cy="96" r="4" fill="' + mid + '"/>';
    } else if (id === "washer") {
      inner = '<rect x="82" y="14" width="76" height="122" rx="10" fill="#f3e9d2" stroke="' + ink + '" stroke-width="2"/>' +
        '<path d="M82 40h76" stroke="' + ink + '" stroke-width="2"/>' +
        '<circle cx="98" cy="27" r="3" fill="' + mid + '"/><circle cx="112" cy="27" r="3" fill="' + amber + '"/><rect x="128" y="23" width="18" height="8" rx="2" fill="' + screen + '"/>' +
        '<circle cx="120" cy="92" r="31" fill="' + green + '"/><circle cx="120" cy="92" r="21" fill="#d9c491"/><circle cx="120" cy="92" r="12" fill="' + screen + '"/>';
    } else if (id === "tv") {
      inner = '<rect x="26" y="24" width="188" height="104" rx="8" fill="' + green + '"/>' +
        '<rect x="36" y="34" width="168" height="84" rx="4" fill="#7d2226"/>' +
        '<polygon points="108,58 108,94 142,76" fill="#d9a92f"/>' +
        '<path d="M164 56h28M164 70h28M164 84h20" stroke="' + screen + '" stroke-width="4" stroke-linecap="round"/>' +
        '<rect x="112" y="128" width="16" height="8" fill="' + ink + '"/><rect x="88" y="136" width="64" height="5" rx="2" fill="' + ink + '"/>';
    } else if (id === "tablet") {
      inner = '<rect x="34" y="28" width="172" height="98" rx="9" fill="' + green + '"/>' +
        '<rect x="44" y="38" width="152" height="78" rx="4" fill="' + screen + '"/>' +
        '<circle cx="120" cy="48" r="3" fill="' + ink + '"/>' +
        '<rect x="62" y="88" width="16" height="18" fill="' + mid + '"/><rect x="86" y="76" width="16" height="30" fill="' + mid + '"/><rect x="110" y="64" width="16" height="42" fill="' + amber + '"/><rect x="134" y="52" width="16" height="54" fill="' + mid + '"/>' +
        '<path d="M44 100h152" stroke="' + ink + '" stroke-width="2"/>';
    } else if (id === "smartwatch") {
      inner = '<rect x="104" y="6" width="32" height="138" rx="10" fill="#40231d"/>' +
        '<rect x="104" y="34" width="32" height="10" fill="' + mid + '"/><rect x="104" y="106" width="32" height="10" fill="' + mid + '"/>' +
        '<rect x="90" y="50" width="60" height="62" rx="16" fill="' + green + '"/>' +
        '<rect x="98" y="58" width="44" height="46" rx="10" fill="' + screen + '"/>' +
        '<path d="M108 92l8-12 8 8 6-10" stroke="' + mid + '" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<rect x="150" y="70" width="6" height="14" rx="3" fill="' + amber + '"/>';
    } else if (id === "earbuds") {
      inner = '<circle cx="100" cy="46" r="13" fill="' + screen + '" stroke="' + ink + '" stroke-width="2"/>' +
        '<rect x="95" y="54" width="10" height="20" rx="5" fill="' + screen + '" stroke="' + ink + '" stroke-width="2"/>' +
        '<circle cx="140" cy="46" r="13" fill="' + screen + '" stroke="' + ink + '" stroke-width="2"/>' +
        '<rect x="135" y="54" width="10" height="20" rx="5" fill="' + screen + '" stroke="' + ink + '" stroke-width="2"/>' +
        '<rect x="74" y="72" width="92" height="60" rx="18" fill="#f3e9d2" stroke="' + ink + '" stroke-width="2"/>' +
        '<path d="M74 94h92" stroke="' + ink + '" stroke-width="2"/>' +
        '<circle cx="120" cy="112" r="4" fill="' + amber + '"/>';
    } else if (id === "aircon") {
      inner = '<rect x="26" y="30" width="188" height="54" rx="12" fill="#f3e9d2" stroke="' + ink + '" stroke-width="2"/>' +
        '<path d="M42 66h156" stroke="' + mid + '" stroke-width="3" stroke-linecap="round"/>' +
        '<path d="M56 44v10M80 44v10M104 44v10M128 44v10M152 44v10M176 44v10" stroke="' + ink + '" stroke-width="2" stroke-linecap="round"/>' +
        '<circle cx="196" cy="74" r="3" fill="' + amber + '"/>' +
        '<path d="M58 102c10 8 22 8 32 0M104 106c10 8 22 8 32 0M150 102c10 8 22 8 32 0" stroke="' + amber + '" stroke-width="3" fill="none" stroke-linecap="round"/>' +
        '<rect x="186" y="98" width="24" height="42" rx="6" fill="' + green + '"/><circle cx="198" cy="110" r="3" fill="' + screen + '"/><path d="M192 122h12M192 130h12" stroke="' + screen + '" stroke-width="2" stroke-linecap="round"/>';
    } else if (id === "microwave") {
      inner = '<rect x="46" y="36" width="148" height="96" rx="9" fill="#f3e9d2" stroke="' + ink + '" stroke-width="2"/>' +
        '<rect x="58" y="48" width="94" height="72" rx="5" fill="' + green + '"/>' +
        '<rect x="66" y="56" width="78" height="56" rx="3" fill="#7d2226"/>' +
        '<rect x="92" y="80" width="26" height="14" rx="3" fill="' + amber + '"/>' +
        '<rect x="160" y="48" width="24" height="72" rx="4" fill="' + pale + '"/>' +
        '<circle cx="172" cy="62" r="3" fill="' + ink + '"/><circle cx="172" cy="78" r="3" fill="' + ink + '"/><circle cx="172" cy="94" r="3" fill="' + mid + '"/>' +
        '<path d="M154 54v60" stroke="' + ink + '" stroke-width="3" stroke-linecap="round"/>';
    } else if (id === "ricecooker") {
      inner = '<ellipse cx="120" cy="56" rx="50" ry="15" fill="' + green + '"/>' +
        '<circle cx="120" cy="44" r="7" fill="' + amber + '"/>' +
        '<rect x="70" y="58" width="100" height="72" rx="16" fill="#f3e9d2" stroke="' + ink + '" stroke-width="2"/>' +
        '<path d="M70 84c-10 2-14 10-12 18M170 84c10 2 14 10 12 18" stroke="' + ink + '" stroke-width="3" fill="none" stroke-linecap="round"/>' +
        '<circle cx="120" cy="104" r="5" fill="' + mid + '"/>' +
        '<path d="M96 92h48" stroke="' + ink + '" stroke-width="2" stroke-linecap="round" opacity=".5"/>' +
        '<rect x="94" y="132" width="52" height="8" rx="4" fill="' + ink + '"/>';
    } else {
      inner = '<rect x="48" y="20" width="144" height="98" rx="8" fill="' + green + '"/>' +
        '<rect x="58" y="30" width="124" height="78" rx="4" fill="' + screen + '"/>' +
        '<rect x="70" y="80" width="14" height="20" fill="' + mid + '"/><rect x="92" y="68" width="14" height="32" fill="' + mid + '"/><rect x="114" y="56" width="14" height="44" fill="' + amber + '"/><rect x="136" y="44" width="14" height="56" fill="' + mid + '"/>' +
        '<path d="M36 126h168l-10 13H46z" fill="#40231d"/>';
    }
    return '<svg viewBox="0 0 240 150" role="img" aria-label="Illustration of item" focusable="false">' + inner + "</svg>";
  }
  function itemVisual(item) {
    if (item && item.imageData) return '<img class="item-photo" src="' + esc(item.imageData) + '" alt="' + esc(item.name) + '">';
    return itemArt(item ? item.art : "phone");
  }

  /* ---------- views: welcome & auth ---------- */
  function vWelcome() {
    return '<div class="view">' +
      '<div class="row-between"><span class="brandmark"><span class="mark">M</span> Marketplace Lending</span>' + sampleTag(true) + "</div>" +
      "<h1 data-focus tabindex=\"-1\">Borrow cash or get the items you need.</h1>" +
      '<p class="lede">Apply for cash loans or electronics installment plans through one convenient application.</p>' +
      '<div class="role-cards">' +
      '<button type="button" class="role-card role-card-primary" data-nav="register">' + icon("banknote") + "<strong>I want to borrow</strong><span>Cash loans and item installment plans — delivered, owned at the end.</span></button>" +
      "</div>" +
      '<div class="spacer"></div>' +
      '<button type="button" class="btn btn-quiet" data-nav="login">I already have an account</button>' +
      alertBox("info", "Prototype demo. Accounts, OTP, verification and money movement are simulated and labeled where they appear. Demo OTP code: <span class=\"kbd-hint\">123456</span>. This app shares its records with the admin portal demo.") +
      "</div>";
  }
  function vRegister() {
    return '<div class="view">' + backAppbar("Create borrower account", "welcome") +
      '<p class="lede">Step 1 of 3 — your details. This is a demo: nothing is sent or stored on a server.</p>' +
      (S.regError ? alertBox("bad", esc(S.regError)) : "") +
      '<form id="form-register" method="post" action="#" novalidate>' +
      '<div class="field"><label for="f-name">Full name <span aria-hidden="true">*</span></label><input id="f-name" name="name" type="text" autocomplete="name" required value="' + esc(S.regDraft.name) + '"><p class="error" role="alert">Please enter your full name.</p></div>' +
      '<div class="field"><label for="f-phone">Mobile number <span aria-hidden="true">*</span></label><input id="f-phone" name="phone" type="tel" autocomplete="tel" inputmode="tel" required value="' + esc(S.regDraft.phone) + '" aria-describedby="phone-hint"><p class="hint" id="phone-hint">We send a one-time code (OTP) to this number. SAMPLE demo — no real SMS.</p><p class="error" role="alert">Please enter your mobile number.</p></div>' +
      '<div class="field"><label for="f-email">Email <span aria-hidden="true">*</span></label><input id="f-email" name="email" type="email" autocomplete="email" autocorrect="off" autocapitalize="none" spellcheck="false" required value="' + esc(S.regDraft.email) + '"><p class="error" role="alert">Please enter a valid email.</p></div>' +
      '<div class="field"><label for="f-pass">Password <span aria-hidden="true">*</span></label><input id="f-pass" name="password" type="password" autocomplete="new-password" minlength="8" required aria-describedby="pass-hint"><p class="hint" id="pass-hint">8 or more characters. Demo only — never reuse a real password here.</p><p class="error" role="alert">Use at least 8 characters.</p></div>' +
      '<button type="submit" class="btn btn-primary">Send one-time code</button>' +
      "</form>" +
      alertBox("warn", "SAMPLE: no SMS is sent. The demo code on the next screen is <span class=\"kbd-hint\">123456</span>.") +
      "</div>";
  }
  function vOtp() {
    if (S.otpLocked) {
      return '<div class="view">' + backAppbar("Code locked", "register") +
        alertBox("bad", "Too many wrong codes. For safety this demo locks after 3 tries — in production you would wait, then request a new code.") +
        '<div class="spacer"></div><button type="button" class="btn btn-primary" id="otp-resend">Send a new code (demo)</button></div>';
    }
    var draft = S.pendingRegistration;
    return '<div class="view">' + backAppbar("Enter one-time code", "register") +
      '<p class="lede">Step 2 of 3. We sent a 6-digit code to <strong>' + esc(draft ? draft.phone : "") + '</strong> (simulated).</p>' +
      '<p id="otp-live" aria-live="polite"></p>' +
      '<form id="form-otp" method="post" action="#" novalidate>' +
      '<div class="field"><label for="f-otp">One-time code <span aria-hidden="true">*</span></label>' +
      '<input id="f-otp" class="otp-input" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" autocorrect="off" autocapitalize="none" spellcheck="false" pattern="\\d{6}" maxlength="6" required aria-describedby="otp-hint otp-live">' +
      '<p class="hint" id="otp-hint">Demo hint: type <span class="kbd-hint">123456</span>. Attempts left: <strong id="otp-left">' + (3 - S.otpAttempts) + "</strong></p>" +
      '<p class="error" role="alert">That code does not match. Check the digits and try again.</p></div>' +
      '<button type="submit" class="btn btn-primary">Verify code</button></form>' +
      '<button type="button" class="btn btn-quiet" id="otp-resend-soft">Resend code</button>' +
      "</div>";
  }
  function docChecklist() {
    var b = me();
    var rows = "";
    function docRow(name, statusKind, statusText, action) {
      return '<div class="doc-row">' + icon("file") + '<div class="grow" style="flex:1"><strong>' + name + '</strong><br><span class="small">' + statusText + '</span></div>' +
        (action || '<span class="pill ' + statusKind + '"><span class="dot"></span>' + statusText + "</span>") + "</div>";
    }
    rows += docRow("Government ID (front)", "good", "Submitted · SAMPLE");
    rows += docRow("Selfie with ID (liveness)", "good", "Submitted · SAMPLE");
    rows += docRow("Proof of income", "warn", "Pending review");
    rows += docRow("Proof of address", "warn", "Pending review");
    return '<section aria-label="Document verification status"><h2 class="section-title">Your documents</h2><div class="stack">' + rows + "</div>" +
      '<p class="small">KYC status from the shared demo record: <strong>' + esc(b ? b.kycStatus : "pending") + "</strong>. The admin portal can verify or reject it.</p></section>";
  }
  function vProfile() {
    var b = me();
    if (!b) return vWelcome();
    return '<div class="view">' + backAppbar("Your profile", S.profileBack || "bhome") +
      stepper(1, 1, "Profile") +
      (b.status !== "active" ? alertBox("warn", "Your account is <strong>" + esc(b.status) + "</strong>. New applications and payments are blocked while suspended.") : "") +
      '<form id="form-profile" method="post" action="#" novalidate>' +
      '<div class="field"><label for="p-name">Full name as on your ID</label><input id="p-name" name="name" type="text" autocomplete="name" value="' + esc(b.name) + '"></div>' +
      '<div class="field"><label for="p-addr">Home address</label><input id="p-addr" name="address" type="text" autocomplete="street-address" value="' + esc(b.address) + '"></div>' +
      '<div class="field"><label for="p-job">Employment / business</label><input id="p-job" name="job" type="text" value="' + esc(b.employment) + '"></div>' +
      '<div class="field"><label for="p-income">Monthly income (₱)</label><input id="p-income" name="income" type="text" inputmode="numeric" value="' + esc(b.monthlyIncome || "") + '"></div>' +
      '<button type="submit" class="btn btn-primary">Save profile</button></form>' +
      docChecklist() +
      '<button type="button" class="btn btn-quiet" id="logout">' + icon("logout") + " Sign out (demo)</button>" +
      "</div>";
  }
  function vLogin() {
    return '<div class="view">' + backAppbar("Sign in", "welcome") +
      '<form id="form-login" method="post" action="#" novalidate>' +
      '<div class="field"><label for="l-email">Email <span aria-hidden="true">*</span></label><input id="l-email" name="email" type="email" autocomplete="username" required value="maria@example.com"><p class="error" role="alert">Enter a registered email.</p></div>' +
      '<div class="field"><label for="l-pass">Password <span aria-hidden="true">*</span></label><input id="l-pass" name="password" type="password" autocomplete="current-password" required value="demo1234"><p class="error" role="alert">Enter any password for this demo.</p></div>' +
      alertBox("info", "Demo accounts: <strong>maria@example.com</strong> (active borrower with a released loan), <strong>juan@example.com</strong>, <strong>maria.santos@example.com</strong>, <strong>pedro@example.com</strong> (suspended). Password is not checked in this demo.") +
      '<button type="submit" class="btn btn-primary">Sign in</button></form>' +
      '<button type="button" class="btn btn-secondary" id="fill-borrower">Fill borrower demo</button>' +
      '<button type="button" class="btn btn-quiet" data-nav="register">Forgot password? (demo)</button>' +
      "</div>";
  }

  /* ---------- borrower: home ---------- */
  function vBHome() {
    var b = me();
    if (!b) return vWelcome();
    var products = activeCash();
    var p = products[0] || null;
    var heroAmount = p ? clamp(20000, p.minAmount, p.maxAmount) : 0;
    var heroMonths = p ? (p.terms.indexOf(6) >= 0 ? 6 : p.terms[0]) : 0;
    var c = p ? Store.quote(heroAmount, heroMonths, p.interestRate, p.processingFee, "cash") : null;
    var apps = myApps();
    var released = apps.filter(function (a) { return a.status === "released"; });
    var nextDue = null;
    released.forEach(function (a) {
      var s = Store.getLoanSummary(a.id);
      if (s && s.nextDue && (!nextDue || new Date(s.nextDue.dueDate) < new Date(nextDue.due.dueDate))) nextDue = { app: a, due: s.nextDue };
    });
    var needsDocs = apps.filter(function (a) { return a.status === "additional_documents"; })[0];
    var activeApp = apps.filter(function (a) { return ["submitted", "under_review", "additional_documents"].indexOf(a.status) >= 0; })[0];
    var todos = "";
    if (needsDocs) todos += '<button type="button" class="list-row" data-nav="tracking" data-id="' + esc(needsDocs.id) + '"><span class="thumb">' + icon("file") + '</span><span class="grow"><span class="title">Documents requested on ' + esc(needsDocs.id) + '</span><span class="meta">' + esc(needsDocs.requiredDocuments.join(", ") || "Additional requirements") + '</span></span>' + icon("chevR") + "</button>";
    if (activeApp && !needsDocs) todos += '<button type="button" class="list-row" data-nav="tracking" data-id="' + esc(activeApp.id) + '"><span class="thumb">' + icon("clock") + '</span><span class="grow"><span class="title">' + esc(activeApp.id) + " · " + esc(APP_STATUS_LABEL[activeApp.status]) + '</span><span class="meta">' + esc(activeApp.productSnapshot.name) + " · " + fmt(activeApp.amount) + '</span></span>' + icon("chevR") + "</button>";
    if (nextDue) todos += '<button type="button" class="list-row" data-nav="schedule" data-id="' + esc(nextDue.app.id) + '"><span class="thumb">' + icon("clock") + '</span><span class="grow"><span class="title">Next payment due ' + fmtDate(nextDue.due.dueDate) + '</span><span class="meta">' + esc(nextDue.app.productSnapshot.name) + " · " + fmt(nextDue.due.amount) + " · SAMPLE</span></span>" + icon("chevR") + "</button>";
    return '<div class="view">' +
      '<div class="row-between"><span class="brandmark"><span class="mark">M</span></span><span class="row-between" style="gap:.4rem">' + sampleTag(true) + '<button type="button" class="icon-btn" data-nav="profile" aria-label="Profile and sign out">' + icon("user") + '</button><button type="button" class="icon-btn" data-nav="notifications" aria-label="Notifications, ' + unread() + ' unread">' + icon("bell") + "</button></span></div>" +
      "<h1 data-focus tabindex=\"-1\">Kumusta, " + esc(b.firstName || b.name) + "</h1>" +
      '<p class="lede">What do you need today?</p>' +
      (b.status !== "active" ? alertBox("warn", "Your account is <strong>" + esc(b.status) + "</strong>. You cannot submit new applications or payments. Existing records are kept.") : "") +
      (p && c ? '<div class="hero"><span class="label">Sample preview · ' + esc(p.name) + " " + fmt(heroAmount) + " · " + heroMonths + ' months</span><span class="big money">' + fmt(c.monthly) + '<span style="font-size:1rem;font-weight:500"> /month</span></span><p class="sub">Total payable ' + fmt(c.total) + " — you always see the full cost before applying.</p>" +
        '<div class="mini-bars" aria-hidden="true"><span class="paid" style="height:45%"></span><span style="height:55%"></span><span style="height:65%"></span><span style="height:75%"></span><span style="height:88%"></span><span class="last" style="height:100%"></span></div><span class="label">' + heroMonths + ' equal monthly payments</span></div>' : alertBox("info", "No active cash loan products right now. The admin portal controls the marketplace.")) +
      '<div class="tile-grid">' +
      '<button type="button" class="tile" data-nav="products">' + icon("banknote") + "<strong>Cash loan</strong><span>" + (products.length ? products.length + " active product" + (products.length > 1 ? "s" : "") + " · SAMPLE rates" : "No active products") + "</span></button>" +
      '<button type="button" class="tile" data-nav="catalog">' + icon("phone") + "<strong>Item installment</strong><span>" + activeItems().length + " items in the marketplace</span></button>" +
      '<button type="button" class="tile" data-nav="myloans">' + icon("wallet") + "<strong>My loans</strong><span>" + released.length + " active · schedule & payments</span></button>" +
      '<button type="button" class="tile" data-nav="support">' + icon("msg") + "<strong>Help & support</strong><span>Complaints and questions</span></button>" +
      "</div>" +
      (todos ? '<section aria-label="To do"><h2 class="section-title">Things to do</h2><div class="stack">' + todos + "</div></section>" : '<section aria-label="To do"><h2 class="section-title">No pending tasks</h2><p class="small">Your applications and payments have nothing waiting on you.</p></section>') +
      "</div>";
  }

  /* ---------- borrower: cash ---------- */
  function vProducts() {
    var products = activeCash();
    var cards = products.map(function (p) {
      return '<button type="button" class="list-row" data-product="' + esc(p.id) + '"><span class="thumb">' + icon(p.icon) + '</span><span class="grow"><span class="title">' + esc(p.name) + '</span><span class="meta">' + esc(p.description) + '</span><span class="meta money">' + fmt(p.minAmount) + " – " + fmt(p.maxAmount) + " · SAMPLE " + p.interestRate.toFixed(2) + "%/mo + " + p.processingFee.toFixed(2) + "% fee</span></span>" + icon("chevR") + "</button>";
    }).join("");
    return '<div class="view">' + backAppbar("Cash loans", "bhome") + sampleTag() +
      '<p class="lede">Pick a loan, check the full cost, then apply. Nothing is approved automatically.</p>' +
      (products.length ? '<div class="stack">' + cards + "</div>" : emptyCard("No active cash products", "Every product is currently deactivated in the admin portal.", '<button type="button" class="btn btn-secondary" data-nav="bhome">Back home</button>')) +
      alertBox("info", "Every preview shows principal, interest, fees and <strong>total payable</strong> before you submit — including on SAMPLE rates.") +
      "</div>";
  }
  function selectedCash() {
    var p = S.calc.productId ? cashById(S.calc.productId) : null;
    if (p) return p;
    var active = activeCash();
    return active[0] || null;
  }
  function calcBoxHtml(c) {
    return kvRows([
      ["Principal", fmt(c.principal)],
      ["Interest (SAMPLE " + c.ratePct.toFixed(2) + "%/mo × " + c.months + " mo)", fmt(c.interest)],
      ["Fee (SAMPLE " + c.feePct.toFixed(2) + "%)", fmt(c.fee)],
      ["<strong>Total payable</strong>", fmt(c.total), "total"],
      ["Monthly payment", fmt(c.monthly)]
    ]);
  }
  function vProductDetail() {
    var p = selectedCash();
    if (!p) return '<div class="view">' + backAppbar("Cash loans", "products") + alertBox("bad", "This product is no longer available. Pick another active product.") + "</div>";
    if (S.calc.amount === null) S.calc.amount = clamp(20000, p.minAmount, p.maxAmount);
    if (S.calc.months === null) S.calc.months = p.terms.indexOf(6) >= 0 ? 6 : p.terms[0];
    if (S.calc.amount < p.minAmount || S.calc.amount > p.maxAmount) S.calc.amount = clamp(S.calc.amount, p.minAmount, p.maxAmount);
    if (p.terms.indexOf(S.calc.months) < 0) S.calc.months = p.terms[0];
    var c = Store.quote(S.calc.amount, S.calc.months, p.interestRate, p.processingFee, "cash");
    var monthOpts = p.terms.map(function (m) { return '<option value="' + m + '"' + (m === S.calc.months ? " selected" : "") + ">" + m + " months</option>"; }).join("");
    return '<div class="view">' + backAppbar(p.name, "products") + sampleTag() +
      '<p class="lede">' + esc(p.description) + "</p>" +
      '<form id="form-calc" method="post" action="#" novalidate>' +
      '<div class="field"><label for="calc-amount">How much do you need? <span class="money" id="calc-amount-label">' + fmt(S.calc.amount) + '</span></label>' +
      '<input id="calc-amount" name="amount" type="range" min="' + p.minAmount + '" max="' + p.maxAmount + '" step="' + p.step + '" value="' + S.calc.amount + '" aria-describedby="calc-range-hint">' +
      '<p class="hint" id="calc-range-hint">Range ' + fmt(p.minAmount) + " to " + fmt(p.maxAmount) + ". SAMPLE slider for the demo.</p></div>" +
      '<div class="field"><label for="calc-months">Repayment term</label><select id="calc-months" name="months">' + monthOpts + "</select></div>" +
      "</form>" +
       '<section class="card" aria-label="Cost preview"><h3>Cost preview — estimate only</h3><div id="calc-breakdown">' + calcBoxHtml(c) + "</div>" +
       '<p class="hint" id="cap-note" role="status">' +
       (c.adjustments.length ? 'SEC MC 14 SAMPLE cap applied: ' + esc(c.adjustments.join(" ")) + " Final terms require review." : "") + "</p></section>" +
      alertBox("warn", "This is an <strong>estimate on SAMPLE rates</strong>, not an offer. Your final offer (if approved) will restate every charge before you accept.") +
      '<div class="spacer"></div><button type="button" class="btn btn-primary" id="calc-apply"' + (accountBlocked() ? " disabled" : "") + ">Apply for this loan</button>" +
      (accountBlocked() ? blockedNotice() : "") + "</div>";
  }
  function vApply(step) {
    var b = me(), p = selectedCash();
    if (!b || !p) return vWelcome();
    var c = Store.quote(S.calc.amount, S.calc.months, p.interestRate, p.processingFee, "cash");
    if (step === 2) {
      return '<div class="view">' + backAppbar("Application — bank details", "apply1") + stepper(2, 2, "Application step 2 of 2") +
        (S.formError ? alertBox("bad", esc(S.formError)) : "") +
        '<form id="form-apply2" method="post" action="#" novalidate>' +
        '<div class="field"><label for="a-purpose">What is this loan for?</label><input id="a-purpose" name="purpose" type="text" value="' + esc(S.apply.purpose) + '"></div>' +
        '<div class="field"><label for="a-account">Where should money go if approved?</label><select id="a-account" name="account"><option>GCash · ··0142</option><option>Maya · ··0142</option><option>Bank account · ··8821</option></select><p class="hint">SAMPLE options — real disbursement needs an activated payment partner.</p></div>' +
        '<section class="card" aria-label="Review your application cost"><h3>Review before you submit</h3>' +
         kvRows([[esc(p.name), fmt(c.principal)], ["Term", c.months + " months"], ["Interest (SAMPLE)", fmt(c.interest)], ["Fee (SAMPLE)", fmt(c.fee)], ["<strong>Total payable</strong>", fmt(c.total), "total"], ["Monthly", fmt(c.monthly)]]) +
         (c.adjustments.length ? '<p class="hint">SEC MC 14 SAMPLE cap applied: ' + esc(c.adjustments.join(" ")) + "</p>" : "") + "</section>" +
        '<div class="field"><label class="check-line"><input type="checkbox" id="a-ack" required> <span>I understand the total above is a <strong>SAMPLE estimate</strong>, approval is not guaranteed, and I must accept a final offer before any money is released.</span></label><p class="error" role="alert">Please tick to confirm you read the cost breakdown.</p></div>' +
        '<button type="submit" class="btn btn-primary">Submit application</button></form></div>';
    }
    return '<div class="view">' + backAppbar("Application — your details", "productdetail") + stepper(1, 2, "Application step 1 of 2") +
      '<p class="lede">' + esc(p.name) + " · " + fmt(S.calc.amount) + " · " + S.calc.months + " months (SAMPLE preview).</p>" +
      '<form id="form-apply1" method="post" action="#" novalidate>' +
      '<fieldset><legend>Work type <span aria-hidden="true">*</span></legend><div class="choice-row">' +
      ["Salaried", "Self-employed", "Business owner"].map(function (t) { return '<label class="choice"><input type="radio" name="type" value="' + t + '"' + (S.apply.type === t ? " checked" : "") + "> " + t + "</label>"; }).join("") +
      "</div></fieldset>" +
      '<div class="field"><label for="a-income">Monthly income (₱) <span aria-hidden="true">*</span></label><input id="a-income" name="income" type="text" inputmode="numeric" required value="' + esc(S.apply.income || b.monthlyIncome || "") + '"><p class="error" role="alert">Please enter your monthly income.</p></div>' +
      '<div class="field"><label for="a-amt">Loan amount (₱)</label><input id="a-amt" name="amount" type="text" inputmode="numeric" value="' + fmt(S.calc.amount) + '" aria-describedby="a-note"><p class="hint" id="a-note">From your calculator preview. Final amount is set in your offer.</p></div>' +
      '<button type="submit" class="btn btn-primary">Continue to review</button></form>' +
      '<p class="small">Your records are saved in the shared demo data as soon as you submit.</p></div>';
  }
  function appTimeline(app) {
    var order = ["submitted", "under_review", "approved", "released"];
    var idx = order.indexOf(app.status);
    if (app.status === "additional_documents") idx = 1;
    if (app.status === "rejected" || app.status === "cancelled") idx = 2;
    var steps = [
      ["Application received", "Submitted from the mobile app"],
      ["Documents & review", "The admin team checks your requirements"],
      [app.status === "rejected" ? "Decision: rejected" : "Decision: approved", app.status === "rejected" ? "See the reason below" : "An offer is prepared for you"],
      ["Released", "Loan funds or item release (simulated)"]
    ];
    return statusTimeline(steps.map(function (s, i) {
      var stateName = i < idx ? "done" : i === idx ? "current" : "";
      if (app.status === "released") stateName = "done";
      if ((app.status === "rejected" || app.status === "cancelled") && i === 2) stateName = "done";
      return [s[0], stateName, s[1]];
    }));
  }
  function vTracking() {
    var app = currentApp();
    if (!app) return '<div class="view">' + backAppbar("Application tracking", "bhome") + emptyCard("No application yet", "Apply for a cash loan or an item installment to see it here.", '<button type="button" class="btn btn-secondary" data-nav="products">Browse cash loans</button>') + "</div>";
    var summary = app.status === "released" ? Store.getLoanSummary(app.id) : null;
    return '<div class="view">' + backAppbar("Application tracking", "bhome") +
      '<div class="card"><div class="row-between"><h3>' + esc(app.productSnapshot.name) + '</h3>' + statusPill(app.status) + "</div>" +
      '<p class="small">Ref ' + esc(app.id) + " · submitted " + fmtDate(app.createdAt) + " · " + fmt(app.amount) + " · " + app.termMonths + " months</p></div>" +
      (app.status === "additional_documents" ? alertBox("warn", "<strong>Additional documents required:</strong> " + esc(app.requiredDocuments.join(", ")) + (app.adminRemarks ? "<br>" + esc(app.adminRemarks) : "")) : "") +
      (app.status === "rejected" ? alertBox("bad", "<strong>Application rejected.</strong> " + esc(app.adminRemarks || "See the admin note in the portal.")) : "") +
      (app.status === "approved" ? alertBox("good", "Approved on SAMPLE terms. Review your offer when you are ready.") : "") +
      (app.status === "cancelled" ? alertBox("info", "You cancelled this application. Nothing is owed.") : "") +
      appTimeline(app) +
      (app.adminRemarks && app.status !== "additional_documents" && app.status !== "rejected" ? alertBox("info", "<strong>Admin note:</strong> " + esc(app.adminRemarks)) : "") +
      (summary ? '<div class="card"><h3>Your loan</h3>' + kvRows([["Total payable", fmt(summary.totalPayable)], ["Verified paid", fmt(summary.amountPaid)], ["Outstanding", fmt(summary.outstanding)], ["Next due", summary.nextDue ? fmtDate(summary.nextDue.dueDate) + " · " + fmt(summary.nextDue.amount) : "Fully paid"]]) + "</div>" : "") +
      (app.status === "additional_documents" ? '<button type="button" class="btn btn-primary" id="track-docs">Submit requested documents (demo)</button>' : "") +
      (app.status === "approved" ? '<button type="button" class="btn btn-primary" id="track-to-offer">' + (app.offerAccepted ? "View accepted offer" : "Review your offer") + "</button>" : "") +
      (app.status === "released" ? '<button type="button" class="btn btn-primary" data-nav="myloans">View my loans</button>' : "") +
      (["rejected", "cancelled"].indexOf(app.status) >= 0 ? '<button type="button" class="btn btn-secondary" data-nav="products">Browse other loans</button>' : "") +
      alertBox("info", "We will never message your contacts, employer or family about this loan. Reminders go only to you.") +
      "</div>";
  }
  function vOffer() {
    var app = currentApp();
    if (!app) return vTracking();
    if (app.status === "released") {
      return '<div class="view">' + backAppbar("Your loan", "bhome") + alertBox("good", "This offer was released. You can now view the schedule and pay.") + '<button type="button" class="btn btn-primary" data-nav="myloans">View my loans</button></div>';
    }
    if (app.status !== "approved") return vTracking();
    var c = { months: app.termMonths, monthly: app.monthlyPayment, total: app.totalPayable, principal: app.amount, interest: app.interest, fee: app.fee, ratePct: app.productSnapshot.interestRate, feePct: app.productSnapshot.processingFee };
    if (app.offerAccepted) {
      return '<div class="view">' + backAppbar("Offer accepted", "bhome") +
        '<div class="center"><span class="receipt-badge">' + icon("check") + '</span><h1 data-focus tabindex="-1">Accepted — waiting for release</h1><p class="lede">The admin portal sees your acceptance. After the admin releases the ' + (app.kind === "item" ? "item" : "funds") + ', your loan appears in My loans.</p></div>' +
        '<div class="card"><h3>What happens next (simulated)</h3><div class="stack"><p class="small">1 · Admin confirms release in the portal.</p><p class="small">2 · You get the final schedule and first due date.</p><p class="small">3 · Repayment starts on the date in your schedule.</p></div></div>' +
        '<button type="button" class="btn btn-primary" data-nav="myloans">View my loans & schedule</button></div>';
    }
    return '<div class="view">' + backAppbar("Your offer", "tracking") + sampleTag() +
      '<p class="lede">Approved (simulated). Read every line — accept only if the total works for you.</p>' +
      '<section class="card" aria-label="Offer cost breakdown"><h3>' + esc(app.productSnapshot.name) + " · " + fmt(app.amount) + "</h3>" + calcBoxHtml(c) + "</section>" +
      '<section class="card" aria-label="Payment schedule summary"><h3>First payments</h3>' + scheduleHtml(c, 0) + "</section>" +
      '<p class="small">Offers are reviewed by the admin team. Declining costs nothing.</p>' +
      '<button type="button" class="btn btn-primary" id="offer-accept">Accept this offer</button>' +
      '<div class="btn-row"><button type="button" class="btn btn-secondary" id="offer-decline">Decline</button></div></div>';
  }

  /* ---------- borrower: items ---------- */
  function vCatalog() {
    var items = activeItems();
    var cats = ["All"].concat(items.reduce(function (acc, i) { if (acc.indexOf(i.category) < 0) acc.push(i.category); return acc; }, []));
    if (cats.indexOf(S.catalogCat) < 0) S.catalogCat = "All";
    var chips = cats.map(function (c) { return '<button type="button" data-cat="' + esc(c) + '" aria-pressed="' + (S.catalogCat === c) + '">' + esc(c) + "</button>"; }).join("");
    var list = items.filter(function (i) { return S.catalogCat === "All" || i.category === S.catalogCat; }).map(function (i) {
      var c = Store.quote(i.price, 12, i.interestRate, i.processingFee);
      var foot = i.stock === 0
        ? '<span class="pill bad" style="align-self:flex-start"><span class="dot"></span>Out of stock</span>'
        : '<span class="item-price-row"><span class="per money">from ' + fmt(c.monthly) + '<span class="small"> /mo · 12 mo</span></span><span class="small money">Cash ' + fmt(i.price) + "</span></span>";
      return '<button type="button" class="item-card" data-item="' + esc(i.id) + '"><span class="item-art">' + itemVisual(i) + '</span><span class="item-card-body"><span class="row-between" style="align-items:flex-start"><span class="title">' + esc(i.name) + '</span><span class="pill">' + esc(i.category) + '</span></span><span class="meta">' + esc(i.description) + "</span>" + foot + "</span></button>";
    }).join("");
    return '<div class="view">' + backAppbar("Item installments", "bhome") + sampleTag() +
      '<p class="lede">Pick an item, get it delivered, pay fixed installments — and it is yours when the term ends.</p>' +
      '<div class="chips" role="group" aria-label="Filter by category">' + chips + "</div>" +
      (items.length ? '<div class="stack">' + list + "</div>" : emptyCard("No items available", "The admin portal has no active item products right now.", '<button type="button" class="btn btn-secondary" data-nav="bhome">Back home</button>')) +
      '<p class="small">SAMPLE catalog. The admin portal controls prices, stock and availability; partner merchants deliver items in production.</p></div>';
  }
  function selectedItem() {
    var it = S.itemCalc.itemId ? itemById(S.itemCalc.itemId) : null;
    if (it) return it;
    var active = activeItems();
    return active[0] || null;
  }
  function vItemDetail() {
    var it = selectedItem();
    if (!it) return '<div class="view">' + backAppbar("Item details", "catalog") + alertBox("bad", "This item is no longer available.") + "</div>";
    if (it.terms.indexOf(S.itemCalc.months) < 0) S.itemCalc.months = it.terms.indexOf(12) >= 0 ? 12 : it.terms[0];
    var c = Store.quote(it.price, S.itemCalc.months, it.interestRate, it.processingFee);
    var monthOpts = it.terms.map(function (m) { return '<option value="' + m + '"' + (m === S.itemCalc.months ? " selected" : "") + ">" + m + " months</option>"; }).join("");
    var out = it.stock === 0 || !it.active;
    return '<div class="view">' + backAppbar("Item details", "catalog") + sampleTag() +
      '<div class="item-card" style="cursor:default"><span class="item-art">' + itemVisual(it) + '</span><span class="item-card-body"><h1 data-focus tabindex="-1" style="font-size:1.2rem">' + esc(it.name) + '</h1><span class="meta">' + esc(it.description) + "</span>" +
      (out ? '<span class="pill bad" style="align-self:flex-start"><span class="dot"></span>Unavailable</span>' : '<span class="pill good" style="align-self:flex-start"><span class="dot"></span>Available · ' + it.stock + " in stock (SAMPLE)</span>") + "</span></div>" +
      '<div class="field"><label for="item-months">Installment term</label><select id="item-months">' + monthOpts + "</select></div>" +
      '<section class="card" aria-label="Item cost breakdown"><h3>Cost breakdown — SAMPLE</h3>' +
      kvRows([["Cash price", fmt(it.price)], ["Interest (SAMPLE " + it.interestRate.toFixed(2) + "%/mo × " + c.months + " mo)", fmt(c.interest)], ["Fee (SAMPLE " + it.processingFee.toFixed(2) + "%)", fmt(c.fee)], ["<strong>Total payable</strong>", fmt(c.total), "total"], ["Monthly payment", fmt(c.monthly)], ["You own it after", c.months + " payments (" + fmtDate(addMonths(c.months)) + ")"]]) + "</section>" +
      alertBox("info", "Pricing model (demo default): cash price plus interest and fees shown separately. Nothing is hidden in a marked-up price.") +
      (out
        ? alertBox("bad", "This item is unavailable right now. Pick another item from the catalog.") + '<button type="button" class="btn btn-secondary" data-nav="catalog">Back to catalog</button>'
        : '<button type="button" class="btn btn-primary" id="item-apply"' + (accountBlocked() ? " disabled" : "") + ">Apply for this item</button>" + (accountBlocked() ? blockedNotice() : "")) +
      "</div>";
  }
  function vItemApply() {
    var it = selectedItem();
    if (!it) return vCatalog();
    var c = Store.quote(it.price, S.itemCalc.months, it.interestRate, it.processingFee);
    return '<div class="view">' + backAppbar("Item application", "itemdetail") + stepper(1, 1, "Item application") +
      (S.formError ? alertBox("bad", esc(S.formError)) : "") +
      '<p class="lede">' + esc(it.name) + " · " + fmt(c.monthly) + "/mo × " + c.months + " months (SAMPLE).</p>" +
      '<form id="form-itemapply" method="post" action="#" novalidate>' +
      '<div class="field"><label for="ia-addr">Delivery address <span aria-hidden="true">*</span></label><input id="ia-addr" name="address" type="text" autocomplete="street-address" required value="123 Sampaloc St, Quezon City"><p class="hint">Simulated delivery — no courier is booked.</p><p class="error" role="alert">Please enter a delivery address.</p></div>' +
      '<div class="field"><label for="ia-when">Preferred delivery window</label><select id="ia-when" name="when"><option>Weekday morning</option><option>Weekday afternoon</option><option>Saturday</option></select></div>' +
      '<section class="card" aria-label="Review item installment cost"><h3>Review the total</h3>' + calcBoxHtml(c) + "</section>" +
      '<div class="field"><label class="check-line"><input type="checkbox" id="ia-ack" required> <span>I understand ownership transfers only after all ' + c.months + " payments, and the total above uses SAMPLE rates.</span></label><p class=\"error\" role=\"alert\">Please confirm ownership terms.</p></div>" +
      '<button type="submit" class="btn btn-primary">Submit item application</button></form></div>';
  }
  function vDelivery() {
    var itemApps = myApps().filter(function (a) { return a.kind === "item" && a.status === "released"; });
    var app = itemApps.filter(function (a) { return a.id === S.lastAppId; })[0] || itemApps[0];
    if (!app) return '<div class="view">' + backAppbar("Delivery tracking", "myloans") + emptyCard("No item order released yet", "Once the admin releases your item application, delivery tracking appears here.", '<button type="button" class="btn btn-secondary" data-nav="catalog">Browse items</button>') + "</div>";
    var stages = [
      ["Order confirmed", "Merchant accepted your installment plan (simulated)"],
      ["Item prepared & quality-checked", "Serial number recorded (simulated)"],
      ["Out for delivery", "Courier is on the way to your address"],
      ["Delivered — yours to use", "Keep the receipt; ownership completes at final payment"]
    ];
    var idx = ["pending", "preparing", "out_for_delivery", "delivered"].indexOf(app.deliveryStatus);
    if (idx < 0) idx = 0;
    var steps = stages.map(function (s, i) { return [s[0], i < idx ? "done" : (i === idx ? "current" : ""), s[1]]; });
    return '<div class="view">' + backAppbar("Delivery tracking", "myloans") + sampleTag() +
      '<div class="card"><div class="row-between"><h3>' + esc(app.productSnapshot.name) + '</h3><span class="pill warn"><span class="dot"></span>' + esc(titleCase(app.deliveryStatus)) + '</span></div><p class="small">Order ' + esc(app.id) + " · " + esc(app.deliveryAddress) + "</p></div>" +
      statusTimeline(steps) +
      (app.deliveryStatus === "delivered"
        ? alertBox("good", "Delivered (simulated). Start using the item now — you own it outright after the final installment.")
        : alertBox("info", "The admin portal updates this delivery status. Refresh or leave this tab open to see changes.")) +
      '<button type="button" class="btn btn-primary" data-nav="schedule" data-id="' + esc(app.id) + '">View payment schedule</button></div>';
  }
  function vOwnership() {
    var app = currentApp();
    var summary = app ? Store.getLoanSummary(app.id) : null;
    if (!app || !summary || summary.outstanding > 0) {
      return '<div class="view">' + backAppbar("Ownership", "myloans") + alertBox("info", "Ownership transfers only after the final installment is verified. Keep paying from My loans.") + '<button type="button" class="btn btn-primary" data-nav="myloans">Back to my loans</button></div>';
    }
    return '<div class="view">' + backAppbar("Ownership confirmed", "myloans") +
      '<div class="center"><span class="receipt-badge">' + icon("check") + '</span><h1 data-focus tabindex="-1">This item is fully yours</h1><p class="lede">Final installment verified (simulated). Ownership of the ' + esc(app.productSnapshot.name) + " has transferred to you — no more payments for this plan.</p></div>" +
      '<div class="card">' + kvRows([["Item", esc(app.productSnapshot.name)], ["Total paid (SAMPLE)", fmt(summary.totalPayable)], ["Ownership date", fmtDate(new Date())], ["Application", esc(app.id)]]) + "</div>" +
      '<button type="button" class="btn btn-primary" data-nav="bhome">Done</button></div>';
  }

  /* ---------- borrower: loans, pay, history ---------- */
  function vMyLoans() {
    var released = releasedApps();
    var inProgress = myApps().filter(function (a) { return a.status !== "released" && a.status !== "cancelled"; });
    var cards = released.map(function (a) {
      var s = Store.getLoanSummary(a.id);
      var paidCount = a.schedule.filter(function (r) { return r.status === "paid"; }).length;
      var pct = Math.round((paidCount / a.schedule.length) * 100);
      return '<section class="card" aria-label="' + esc(a.productSnapshot.name) + ' plan"><div class="row-between"><h3>' + esc(a.productSnapshot.name) + '</h3>' + statusPill(a.status) + "</div>" +
        '<p class="small money">Next: ' + (s.nextDue ? fmt(s.nextDue.amount) + " due " + fmtDate(s.nextDue.dueDate) : "Fully paid") + " · " + fmt(s.outstanding) + " outstanding (SAMPLE)</p>" +
        '<div class="progress" role="progressbar" aria-valuenow="' + paidCount + '" aria-valuemin="0" aria-valuemax="' + a.schedule.length + '" aria-label="' + paidCount + ' of ' + a.schedule.length + ' payments made"><div style="width:' + pct + '%"></div></div><div class="progress-meta"><span>' + paidCount + " of " + a.schedule.length + ' paid</span><span>' + fmt(s.amountPaid) + " paid</span></div>" +
        '<div class="btn-row two" style="margin-top:.7rem"><button type="button" class="btn btn-secondary" data-nav="schedule" data-id="' + esc(a.id) + '">Schedule</button><button type="button" class="btn btn-secondary" data-nav="pay" data-id="' + esc(a.id) + '">Pay</button></div>' +
        (a.kind === "item" ? '<button type="button" class="btn btn-quiet" data-nav="delivery" data-id="' + esc(a.id) + '" style="margin-top:.4rem">Delivery tracking</button>' : "") +
        (s.outstanding === 0 && a.kind === "item" ? '<button type="button" class="btn btn-quiet" data-nav="ownership" data-id="' + esc(a.id) + '">View ownership</button>' : "") +
        "</section>";
    }).join("");
    return '<div class="view">' + backAppbar("My loans", "bhome") +
      (released.length ? '<div class="stack">' + cards + "</div>" : emptyCard("No released loans yet", "Approved and released applications appear here with their schedule and payments.", '<button type="button" class="btn btn-secondary" data-nav="products">Browse cash loans</button>')) +
      (inProgress.length ? '<section aria-label="Applications in progress"><h2 class="section-title">Applications in progress</h2><div class="stack">' + inProgress.map(function (a) {
        return '<button type="button" class="list-row" data-nav="tracking" data-id="' + esc(a.id) + '"><span class="thumb">' + icon("file") + '</span><span class="grow"><span class="title">' + esc(a.id) + " · " + esc(a.productSnapshot.name) + '</span><span class="meta">' + fmt(a.amount) + " · " + esc(APP_STATUS_LABEL[a.status]) + '</span></span>' + icon("chevR") + "</button>";
      }).join("") + "</div></section>" : "") +
      '<button type="button" class="btn btn-primary" data-nav="products">Apply for another loan</button>' +
      '<button type="button" class="btn btn-secondary" data-nav="history">Payment history</button></div>';
  }
  function vSchedule() {
    var app = currentApp();
    if (!app || app.status !== "released") return vMyLoans();
    var s = Store.getLoanSummary(app.id);
    return '<div class="view">' + backAppbar("Payment schedule", "myloans") + sampleTag() +
      '<section class="card" aria-label="Loan schedule"><div class="row-between"><h3>' + esc(app.productSnapshot.name) + '</h3><span class="pill">' + esc(app.id) + '</span></div>' +
      '<p class="small money">' + fmt(app.monthlyPayment) + "/mo · " + app.termMonths + " months · outstanding " + fmt(s.outstanding) + "</p>" +
      appScheduleHtml(app) + "</section>" +
      '<p class="small">Late-payment charges (if any) are always shown here before they apply. SAMPLE demo — production policy needs counsel + accountant sign-off.</p>' +
      '<button type="button" class="btn btn-primary" data-nav="pay" data-id="' + esc(app.id) + '">Pay an installment</button></div>';
  }
  function releasedForPick() { return releasedApps(); }
  function pickPayApp() {
    var list = releasedForPick();
    if (S.payAppId) {
      var found = list.filter(function (a) { return a.id === S.payAppId; })[0];
      if (found) return found;
    }
    return list[0] || null;
  }
  function vPay() {
    var list = releasedForPick();
    if (!list.length) return vMyLoans();
    var app = pickPayApp();
    S.payAppId = app.id;
    var summary = Store.getLoanSummary(app.id);
    var due = summary.nextDue ? summary.nextDue.amount : summary.outstanding;
    var pendingTx = myTxs().filter(function (t) { return t.applicationId === app.id && t.status === "pending"; })[0];
    if (summary.outstanding <= 0) {
      return '<div class="view">' + backAppbar("Make a payment", "myloans") +
        alertBox("good", "This loan is fully paid. Nothing is outstanding.") +
        '<button type="button" class="btn btn-primary" data-nav="history">View payment history</button></div>';
    }
    var channels = ["GCash", "Maya", "Bank transfer"].map(function (ch) {
      return '<label class="choice"><input type="radio" name="channel" value="' + ch + '"' + (S.payChannel === ch ? " checked" : "") + "> " + ch + '<span class="small">· simulated</span></label>';
    }).join("");
    return '<div class="view">' + backAppbar("Make a payment", "myloans") + sampleTag() +
      (list.length > 1 ? '<div class="field"><label for="pay-app">Loan</label><select id="pay-app">' + list.map(function (a) { return '<option value="' + esc(a.id) + '"' + (a.id === app.id ? " selected" : "") + ">" + esc(a.productSnapshot.name) + " · " + esc(a.id) + "</option>"; }).join("") + "</select></div>" : "") +
      '<div class="hero"><span class="label">' + esc(app.productSnapshot.name) + ' · next installment</span><span class="big money">' + fmt(due) + '</span><p class="sub">' + (summary.nextDue ? "Due " + fmtDate(summary.nextDue.dueDate) : "Outstanding " + fmt(summary.outstanding)) + " (SAMPLE)</p></div>" +
      (accountBlocked() ? blockedNotice() : "") +
      (pendingTx ? alertBox("warn", "You already have a pending payment <strong>" + esc(pendingTx.id) + "</strong> awaiting admin verification. The balance updates after it is verified.") : "") +
      '<form id="form-pay" method="post" action="#" novalidate>' +
      '<div class="field"><label for="pay-amount">Amount (₱)</label><input id="pay-amount" name="amount" type="text" inputmode="decimal" value="' + due.toFixed(2) + '" aria-describedby="pay-amount-hint"><p class="hint" id="pay-amount-hint">Outstanding balance: ' + fmt(summary.outstanding) + "</p><p class=\"error\" role=\"alert\">Enter an amount within the outstanding balance.</p></div>" +
      '<fieldset><legend>Pay with (simulated)</legend><div class="stack">' + channels + "</div></fieldset>" +
      alertBox("warn", "<strong>A payment screenshot is never proof of payment.</strong> Only a verified provider result — or authorized manual verification in the admin portal — marks a payment successful.") +
      '<div id="pay-live" aria-live="polite"></div>' +
      '<button type="submit" class="btn btn-primary"' + (pendingTx || accountBlocked() ? " disabled" : "") + ">Submit payment (simulated)</button></form></div>";
  }
  function vReceipt() {
    var tx = S.lastTxnId ? myTxs().filter(function (t) { return t.id === S.lastTxnId; })[0] : null;
    if (!tx) return vHistory();
    var app = appById(tx.applicationId);
    var tone = tx.status === "verified" ? "good" : tx.status === "rejected" ? "bad" : "warn";
    var statusLabel = tx.status === "verified" ? "Verified" : tx.status === "rejected" ? "Rejected" : "Pending verification";
    var headline = tx.status === "verified" ? "Payment verified" : tx.status === "rejected" ? "Payment rejected" : "Payment submitted";
    var lede = tx.status === "verified"
      ? "Your payment was verified by the admin team. Your balance and payment history are updated."
      : tx.status === "rejected"
        ? "The payment could not be verified. Check the note below and try again."
        : "Simulated submission received. The admin portal verifies it before your balance changes.";
    return '<div class="view">' + backAppbar("Payment receipt", "myloans") +
      '<div class="center"><span class="receipt-badge">' + icon(tx.status === "rejected" ? "x" : "check") + '</span><h1 data-focus tabindex="-1">' + headline + '</h1><p class="lede">' + lede + '</p></div>' +
      '<div class="card">' + kvRows([["Transaction", esc(tx.id)], ["Amount", fmt(tx.amount)], ["Channel (simulated)", esc(tx.channel)], ["Reference", esc(tx.reference)], ["Date", fmtDateTime(tx.submittedAt)], ["Loan", esc(app ? app.productSnapshot.name : tx.applicationId)], ["Status", '<span class="pill ' + tone + '"><span class="dot"></span>' + statusLabel + '</span>']]) + "</div>" +
      (tx.note ? alertBox(tx.status === "rejected" ? "bad" : "info", esc(tx.note)) : "") +
      (tx.status === "pending" ? alertBox("info", "Open the admin portal → Payments → verify " + esc(tx.id) + ". Then your payment history and outstanding balance update here automatically.") : "") +
      '<button type="button" class="btn btn-primary" data-nav="history">View payment history</button></div>';
  }
  function vHistory() {
    var txs = myTxs();
    var verified = txs.filter(function (t) { return t.status === "verified"; }).reduce(function (s, t) { return s + t.amount; }, 0);
    return '<div class="view">' + backAppbar("Payment history", "myloans") +
      '<section class="card" aria-label="All payments"><h3>All payments</h3>' +
      (txs.length ? txs.map(function (t) {
        var tone = t.status === "verified" ? "good" : t.status === "rejected" ? "bad" : "warn";
        return '<div class="schedule-row"><span>' + fmtDate(t.submittedAt) + " · " + esc(t.applicationId) + ' <span class="when">· ' + esc(t.channel) + " (simulated)</span></span><span class=\"money\">" + fmt(t.amount) + ' <span class="pill ' + tone + '"><span class="dot"></span>' + esc(titleCase(t.status)) + "</span></span></div>";
      }).join("") : '<p class="small">No payments yet.</p>') + "</section>" +
      '<p class="small">Verified payments total: <strong>' + fmt(verified) + '</strong>. Only verified payments reduce your balance. A screenshot never counts as proof.</p></div>';
  }

  /* ---------- shared: notifications & support ---------- */
  function vNotifications() {
    var b = me();
    var items = b ? Store.listNotifications("borrower", b.id) : [];
    return '<div class="view">' + backAppbar("Notifications", "bhome") +
      (items.length ? '<div class="stack">' + items.map(function (n) {
        return '<div class="card"><div class="row-between"><strong>' + esc(n.title) + '</strong><span class="small">' + fmtDate(n.createdAt) + '</span></div><p class="small">' + esc(n.body) + "</p>" + (n.read ? "" : '<span class="pill warn"><span class="dot"></span>Unread</span>') + "</div>";
      }).join("") + "</div>" : emptyCard("No notifications", "Registration, application and payment updates appear here.", "")) +
      (items.length ? '<button type="button" class="btn btn-secondary" id="notif-read">Mark all as read</button>' : "") +
      '<p class="small">Reminders go only to you. We never contact your family, employer or contacts about a loan.</p></div>';
  }
  function vSupport() {
    var topics = ["My application", "A payment", "An item order", "Complaint about collection", "Something else"];
    var opts = topics.map(function (t, i) { return '<label class="choice"><input type="radio" name="topic" value="' + t + '"' + (i === 0 ? " checked" : "") + "> " + t + "</label>"; }).join("");
    var sent = S.ticketSent ? alertBox("good", "Ticket <strong>SAMPLE-TKT-2041</strong> sent (simulated). Reference only — no real support queue exists in this demo. We reply within our published hours.") : "";
    return '<div class="view">' + backAppbar("Help & support", "bhome") + sent +
      '<form id="form-support" method="post" action="#" novalidate>' +
      '<fieldset><legend>What is this about?</legend><div class="stack">' + opts + "</div></fieldset>" +
      '<div class="field"><label for="s-msg">Message <span aria-hidden="true">*</span></label><textarea id="s-msg" name="message" required placeholder="Tell us what happened, in your own words."></textarea><p class="error" role="alert">Please write a short message.</p></div>' +
      '<button type="submit" class="btn btn-primary">Send ticket (simulated)</button></form>' +
      '<section class="card" aria-label="How we collect fairly"><h3>How we collect — fairly</h3><p class="small">We never shame borrowers, never post loan details online, and never contact your family, employer or contacts about a loan. If any collector does that, report it here — it is a serious violation.</p></section></div>';
  }

  /* ---------- router & tabbar ---------- */
  var VIEWS = {
    welcome: vWelcome, register: vRegister, otp: vOtp, profile: vProfile, login: vLogin,
    bhome: vBHome, products: vProducts, productdetail: vProductDetail,
    apply1: function () { return vApply(1); }, apply2: function () { return vApply(2); },
    tracking: vTracking, offer: vOffer, catalog: vCatalog, itemdetail: vItemDetail,
    itemapply: vItemApply, delivery: vDelivery, ownership: vOwnership,
    myloans: vMyLoans, schedule: vSchedule, pay: vPay, receipt: vReceipt, history: vHistory,
    notifications: vNotifications, support: vSupport
  };
  var AUTH_ROUTES = ["welcome", "register", "otp", "login"];
  var TABKEY = {};
  ["bhome", "products", "productdetail", "apply1", "apply2", "tracking", "offer"].forEach(function (r) { TABKEY[r] = "loans"; });
  ["catalog", "itemdetail", "itemapply", "delivery", "ownership"].forEach(function (r) { TABKEY[r] = "items"; });
  ["myloans", "schedule", "pay", "receipt", "history"].forEach(function (r) { TABKEY[r] = "loans"; });
  TABKEY.notifications = "alerts"; TABKEY.support = "support"; TABKEY.bhome = "home"; TABKEY.profile = "home";

  function renderTabs() {
    if (!TABKEY[S.route]) { tabEl.hidden = true; tabEl.innerHTML = ""; return; }
    var tabs = [["home", "Home", "home", "bhome"], ["loans", "Loans", "wallet", "myloans"], ["items", "Items", "phone", "catalog"], ["alerts", "Alerts", "bell", "notifications"], ["support", "Support", "msg", "support"]];
    tabEl.hidden = false;
    var current = TABKEY[S.route] || "home";
    var un = unread();
    tabEl.innerHTML = tabs.map(function (t) {
      var dot = t[0] === "alerts" && un > 0 ? ' class="badge-dot"' : "";
      var ic = '<span style="position:relative;display:inline-flex"' + dot + ">" + icon(t[2]) + "</span>";
      return '<button type="button" data-nav="' + t[3] + '"' + (current === t[0] ? ' aria-current="page"' : "") + ">" + ic + "<span>" + t[1] + "</span></button>";
    }).join("");
  }
  function go(route, params) {
    if (!AUTH_ROUTES.includes(route) && !me() && route !== "profile") {
      route = "welcome";
    }
    if (route === "profile" && !me()) route = "welcome";
    S.route = route;
    if (params) S.params = params;
    var fn = VIEWS[route] || vWelcome;
    appEl.innerHTML = fn();
    appEl.scrollTop = 0;
    renderTabs();
    bindView(route);
    var h = appEl.querySelector("[data-focus]");
    if (h) h.focus({ preventScroll: true });
  }
  function rerenderLive() {
    var LIVE = ["bhome", "myloans", "schedule", "history", "notifications", "catalog", "itemdetail", "delivery", "ownership", "products", "tracking", "offer", "receipt", "pay", "productdetail", "profile"];
    if (LIVE.includes(S.route)) go(S.route, S.params);
  }

  /* ---------- validation helpers ---------- */
  function markError(input, bad) {
    var field = input.closest(".field");
    if (field) field.setAttribute("data-error", bad ? "true" : "false");
    input.setAttribute("aria-invalid", bad ? "true" : "false");
    return !bad;
  }
  function req(input) { return markError(input, !String(input.value || "").trim()); }
  function numVal(el) { return parseFloat(String(el.value).replace(/[^0-9.]/g, "")) || 0; }

  /* ---------- per-view bindings ---------- */
  function bindView(route) {
    if (route === "otp") {
      var form = document.getElementById("form-otp");
      if (!form) return;
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var input = document.getElementById("f-otp");
        if (input.value.trim() === "123456") {
          if (!S.pendingRegistration) { go("register"); return; }
          try {
            var b = Store.registerBorrower(S.pendingRegistration);
            Store.verifyOtp(b.id);
            setSession(b.id);
            S.otpAttempts = 0;
            S.pendingRegistration = null;
            S.profileBack = "bhome";
            go("profile");
          } catch (err) {
            S.otpLocked = false;
            S.regError = err.message;
            go("register");
          }
          return;
        }
        S.otpAttempts++;
        markError(input, true);
        var left = document.getElementById("otp-left");
        if (left) left.textContent = String(Math.max(0, 3 - S.otpAttempts));
        var live = document.getElementById("otp-live");
        if (live) live.textContent = "Wrong code. " + Math.max(0, 3 - S.otpAttempts) + " attempts left.";
        if (S.otpAttempts >= 3) { S.otpLocked = true; go("otp"); }
        input.select();
      });
      var resend = document.getElementById("otp-resend-soft");
      if (resend) resend.addEventListener("click", function () { S.otpAttempts = 0; go("otp"); });
      var lockedBtn = document.getElementById("otp-resend");
      if (lockedBtn) lockedBtn.addEventListener("click", function () { S.otpLocked = false; S.otpAttempts = 0; go("otp"); });
    }
    if (route === "register") {
      document.getElementById("form-register").addEventListener("submit", function (e) {
        e.preventDefault();
        S.regError = "";
        var ok = true;
        ["f-name", "f-phone", "f-email", "f-pass"].forEach(function (id) { ok = req(document.getElementById(id)) && ok; });
        var pass = document.getElementById("f-pass");
        if (pass.value.length < 8) { markError(pass, true); ok = false; }
        if (!ok) { var first = document.querySelector('[data-error="true"] input'); if (first) first.focus(); return; }
        var draft = {
          name: document.getElementById("f-name").value.trim(),
          phone: document.getElementById("f-phone").value.trim(),
          email: document.getElementById("f-email").value.trim()
        };
        var existing = Store.findBorrowerByContact(draft.email, draft.phone);
        if (existing) {
          S.regError = "An account with that email or mobile number already exists (" + existing.id + "). Sign in instead.";
          go("register");
          return;
        }
        S.regDraft = draft;
        S.pendingRegistration = draft;
        go("otp");
      });
    }
    if (route === "login") {
      document.getElementById("form-login").addEventListener("submit", function (e) {
        e.preventDefault();
        var email = document.getElementById("l-email"), pass = document.getElementById("l-pass");
        var ok = req(email) && req(pass);
        if (!ok) return;
        var b = Store.findBorrowerByContact(email.value.trim(), "");
        if (!b) { markError(email, true); return; }
        setSession(b.id);
        go("bhome");
      });
      document.getElementById("fill-borrower").addEventListener("click", function () {
        var b = Store.findBorrowerByContact("maria@example.com", "");
        if (!b) return;
        document.getElementById("l-email").value = "maria@example.com";
        document.getElementById("l-pass").value = "demo1234";
        setSession(b.id);
        go("bhome");
      });
    }
    if (route === "profile") {
      document.getElementById("form-profile").addEventListener("submit", function (e) {
        e.preventDefault();
        var b = me();
        if (!b) return;
        try {
          Store.updateBorrowerProfile(b.id, {
            name: document.getElementById("p-name").value,
            address: document.getElementById("p-addr").value,
            employment: document.getElementById("p-job").value,
            monthlyIncome: document.getElementById("p-income").value
          });
          go("bhome");
        } catch (err) {
          S.formError = err.message;
          go("profile");
        }
      });
      var logout = document.getElementById("logout");
      if (logout) logout.addEventListener("click", function () { clearSession(); go("welcome"); });
      return;
    }
    if (route === "productdetail") {
      var range = document.getElementById("calc-amount"), sel = document.getElementById("calc-months");
      if (!range || !sel) return;
      function upd() {
        S.calc.amount = parseInt(range.value, 10); S.calc.months = parseInt(sel.value, 10);
        var p = selectedCash();
        document.getElementById("calc-amount-label").textContent = fmt(S.calc.amount);
         var preview = Store.quote(S.calc.amount, S.calc.months, p.interestRate, p.processingFee, "cash");
         document.getElementById("calc-breakdown").innerHTML = calcBoxHtml(preview);
         var capNote = document.getElementById("cap-note");
         if (capNote) capNote.textContent = preview.adjustments.length ? "SEC MC 14 SAMPLE cap applied: " + preview.adjustments.join(" ") + " Final terms require review." : "";
      }
      range.addEventListener("input", upd); sel.addEventListener("change", upd);
      document.getElementById("calc-apply").addEventListener("click", function () {
        var b = me();
        if (b && b.status === "suspended") { go("bhome"); return; }
        S.formError = "";
        go("apply1");
      });
    }
    if (route === "apply1") {
      document.getElementById("form-apply1").addEventListener("submit", function (e) {
        e.preventDefault();
        if (!req(document.getElementById("a-income"))) { document.getElementById("a-income").focus(); return; }
        var t = document.querySelector('input[name="type"]:checked');
        if (t) S.apply.type = t.value;
        S.apply.income = document.getElementById("a-income").value;
        go("apply2");
      });
    }
    if (route === "apply2") {
      document.getElementById("form-apply2").addEventListener("submit", function (e) {
        e.preventDefault();
        var ack = document.getElementById("a-ack");
        if (!ack.checked) { markError(ack, true); ack.focus(); return; }
        var p = selectedCash(), b = me();
        if (!p || !b) return;
        try {
          var app = Store.createCashApplication({
            borrowerId: b.id, productId: p.id, amount: S.calc.amount,
            termMonths: S.calc.months, purpose: document.getElementById("a-purpose").value
          });
          S.lastAppId = app.id;
          S.formError = "";
          go("tracking");
        } catch (err) {
          S.formError = err.message;
          go("apply2");
        }
      });
    }
    if (route === "tracking") {
      var docsBtn = document.getElementById("track-docs");
      if (docsBtn) docsBtn.addEventListener("click", function () {
        var app = currentApp();
        if (!app) return;
        try { Store.submitAdditionalDocuments(app.id); go("tracking"); }
        catch (err) { alert(err.message); }
      });
      var offerBtn = document.getElementById("track-to-offer");
      if (offerBtn) offerBtn.addEventListener("click", function () { go("offer"); });
    }
    if (route === "offer") {
      var acc = document.getElementById("offer-accept"), dec = document.getElementById("offer-decline");
      if (acc) acc.addEventListener("click", function () {
        var app = currentApp();
        if (!app) return;
        try { Store.acceptOffer(app.id); go("offer"); } catch (err) { alert(err.message); }
      });
      if (dec) dec.addEventListener("click", function () {
        var app = currentApp();
        if (!app) return;
        if (!window.confirm("Decline this offer? The application closes with nothing owed.")) return;
        try { Store.cancelApplication(app.id, "Declined by borrower."); go("tracking"); } catch (err) { alert(err.message); }
      });
    }
    if (route === "itemdetail") {
      var months = document.getElementById("item-months");
      if (months) months.addEventListener("change", function (e) { S.itemCalc.months = parseInt(e.target.value, 10); go("itemdetail"); });
      var b2 = document.getElementById("item-apply");
      if (b2) b2.addEventListener("click", function () { S.formError = ""; go("itemapply"); });
    }
    if (route === "itemapply") {
      document.getElementById("form-itemapply").addEventListener("submit", function (e) {
        e.preventDefault();
        var ok = req(document.getElementById("ia-addr"));
        var ack = document.getElementById("ia-ack");
        if (!ack.checked) { markError(ack, true); ok = false; }
        if (!ok) return;
        var it = selectedItem(), b = me();
        if (!it || !b) return;
        try {
          var app = Store.createItemApplication({
            borrowerId: b.id, productId: it.id, termMonths: S.itemCalc.months,
            deliveryAddress: document.getElementById("ia-addr").value
          });
          S.lastAppId = app.id;
          S.formError = "";
          go("tracking");
        } catch (err) {
          S.formError = err.message;
          go("itemapply");
        }
      });
    }
    if (route === "pay") {
      var appSelect = document.getElementById("pay-app");
      if (appSelect) appSelect.addEventListener("change", function (e) { S.payAppId = e.target.value; go("pay"); });
      document.querySelectorAll('input[name="channel"]').forEach(function (r) {
        r.addEventListener("change", function () { S.payChannel = r.value; });
      });
      var payForm = document.getElementById("form-pay");
      if (payForm) payForm.addEventListener("submit", function (e) {
        e.preventDefault();
        if (S.paying) return;
        var amountEl = document.getElementById("pay-amount");
        var amount = numVal(amountEl);
        var app = pickPayApp();
        if (!app) return;
        if (accountBlocked()) {
          document.getElementById("pay-live").innerHTML = alertBox("bad", "Your account is suspended. Ask an admin to reactivate it before paying.");
          return;
        }
        var summary = Store.getLoanSummary(app.id);
        if (!amount || amount <= 0) { markError(amountEl, true); return; }
        if (amount > summary.outstanding) { markError(amountEl, true); return; }
        S.paying = true;
        var live = document.getElementById("pay-live");
        live.innerHTML = alertBox("info", "Checking with the provider (simulated)…");
        var submitBtn = payForm.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;
        setTimeout(function () {
          try {
            var tx = Store.submitPayment({ borrowerId: me().id, applicationId: app.id, amount: amount, channel: S.payChannel });
            S.lastTxnId = tx.id;
            S.paying = false;
            go("receipt");
          } catch (err) {
            S.paying = false;
            live.innerHTML = alertBox("bad", esc(err.message));
            if (submitBtn) submitBtn.disabled = false;
          }
        }, 700);
      });
    }
    if (route === "notifications") {
      var readBtn = document.getElementById("notif-read");
      if (readBtn) readBtn.addEventListener("click", function () {
        var b = me();
        if (b) Store.markAllNotificationsRead("borrower", b.id);
        go("notifications");
      });
    }
    if (route === "support") {
      document.getElementById("form-support").addEventListener("submit", function (e) {
        e.preventDefault();
        if (!req(document.getElementById("s-msg"))) { document.getElementById("s-msg").focus(); return; }
        S.ticketSent = true;
        go("support");
      });
    }
  }

  /* ---------- global events ---------- */
  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-nav]");
    if (el) {
      var target = el.getAttribute("data-nav");
      var id = el.getAttribute("data-id");
      if (id) S.lastAppId = id;
      if (target === "profile") S.profileBack = S.route === "bhome" || TABKEY[S.route] ? "bhome" : "otp";
      go(target);
      return;
    }
    var prod = e.target.closest("[data-product]");
    if (prod) {
      S.calc.productId = prod.getAttribute("data-product");
      S.calc.amount = null;
      S.calc.months = null;
      go("productdetail");
      return;
    }
    var item = e.target.closest("[data-item]");
    if (item) { S.itemCalc.itemId = item.getAttribute("data-item"); S.itemCalc.months = 12; go("itemdetail"); return; }
    var cat = e.target.closest("[data-cat]");
    if (cat) { S.catalogCat = cat.getAttribute("data-cat"); go("catalog"); return; }
  });

  document.getElementById("reset-demo").addEventListener("click", function () {
    if (!window.confirm("Reset all shared demo data? This affects both the mobile app and the admin portal.")) return;
    Store.reset();
    clearSession();
    S.lastAppId = null;
    S.lastTxnId = null;
    go("welcome");
  });

  /* ---------- live synchronization ---------- */
  Store.subscribe(function () {
    // If the shared data was reset, the signed-in borrower may no longer exist.
    if (sessionId && !Store.getBorrower(sessionId)) {
      clearSession();
      if (!AUTH_ROUTES.includes(S.route)) { go("welcome"); return; }
    }
    var active = document.activeElement;
    var typing = active && appEl.contains(active) && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName);
    if (typing) return; // keep the borrower's typed input
    rerenderLive();
    renderTabs();
  });

  /* ---------- boot ---------- */
  if (me()) go("bhome");
  else go("welcome");
})();
