/* Placeholder Lending (SAMPLE) — mobile prototype demo logic.
   Simulated only: no network calls, no real accounts, payments, or providers.
   All pricing values are SAMPLE placeholders from Mobile-Prototype-Brief v1.0. */

"use strict";

const PRODUCTS = {
  salary: {
    key: "salary",
    name: "Sample Salary Loan",
    minAmount: 5000,
    maxAmount: 50000,
    minMonths: 3,
    maxMonths: 12,
    sampleMonthlyRatePct: 2.0,
    sampleFeePct: 1.0,
    who: "Sample salaried borrowers",
    docs: "Valid ID and proof of income (sample checklist)"
  },
  business: {
    key: "business",
    name: "Sample Small Business Loan",
    minAmount: 10000,
    maxAmount: 100000,
    minMonths: 3,
    maxMonths: 24,
    sampleMonthlyRatePct: 2.5,
    sampleFeePct: 1.0,
    who: "Sample small business owners",
    docs: "Valid ID, proof of income or business activity (sample checklist)"
  }
};

const DEMO_OTP = "123456";
const STORAGE_KEY = "placeholder-lending-demo-v1";

const defaultState = function () {
  return {
    accountStarted: false,
    otpVerified: false,
    profileSaved: false,
    name: "Maria Dela Cruz",
    draftProfile: null,
    draftApplication: null,
    docs: { id: "not-started", income: "rejected" },
    application: null,
    loan: null,
    payments: [],
    paymentSeq: 0,
    notifications: [
      {
        id: 1,
        title: "Welcome to the sample demo",
        body: "This is a simulated notification. No real messages are sent.",
        read: false,
        date: "06 Dec 2026"
      },
      {
        id: 2,
        title: "Sample terms reminder",
        body: "All rates and fees in this demo are samples, not real offers.",
        read: false,
        date: "06 Dec 2026"
      }
    ],
    tickets: []
  };
};

let state = loadState();

function loadState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    return Object.assign(defaultState(), parsed || {});
  } catch (err) {
    return defaultState();
  }
}

function saveState() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    /* Storage may be unavailable (for example some file contexts). Demo still works in memory. */
  }
}

function $(selector, root) {
  return (root || document).querySelector(selector);
}
function $all(selector, root) {
  return Array.prototype.slice.call((root || document).querySelectorAll(selector));
}

const moneyFormatter = new Intl.NumberFormat("en-PH", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

function money(value) {
  return "\u20B1" + moneyFormatter.format(Number(value || 0));
}

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function parseAmount(raw) {
  if (raw === null || raw === undefined) return NaN;
  const cleaned = String(raw).replace(/[^0-9.]/g, "");
  if (!cleaned) return NaN;
  return Number(cleaned);
}

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric"
});

function formatDate(date) {
  return dateFormatter.format(date);
}

function addMonths(date, months) {
  const d = new Date(date.getTime());
  d.setMonth(d.getMonth() + months);
  return d;
}

function today() {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  return d;
}

/* Demo preview math only. Production money math must be server-side decimal
   arithmetic with accountant-approved formulas (see Decision-Log D-07). */
function computeQuote(productKey, amount, months) {
  const p = PRODUCTS[productKey] || PRODUCTS.salary;
  const principal = round2(amount);
  const interest = round2(principal * (p.sampleMonthlyRatePct / 100) * months);
  const fee = round2(principal * (p.sampleFeePct / 100));
  const total = round2(principal + interest + fee);
  const monthly = months > 0 ? round2(total / months) : 0;
  return {
    productKey: p.key,
    productName: p.name,
    principal: principal,
    interest: interest,
    fee: fee,
    total: total,
    months: months,
    monthly: monthly
  };
}

function buildInstallments(quote, startDate) {
  const rows = [];
  let allocated = 0;
  for (let i = 1; i <= quote.months; i += 1) {
    let amount;
    if (i < quote.months) {
      amount = quote.monthly;
      allocated = round2(allocated + amount);
    } else {
      amount = round2(quote.total - allocated);
    }
    rows.push({
      n: i,
      due: formatDate(addMonths(startDate, i)),
      amount: amount,
      paidAmount: 0
    });
  }
  return rows;
}

function announce(message) {
  const el = $("#announcer");
  if (el) el.textContent = message;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function badge(text, kind) {
  const b = el("span", "badge badge-dot " + (kind || ""), text);
  return b;
}

/* ---------------- Navigation ---------------- */

const SCREEN_TITLES = {
  home: "home-title",
  register: "register-title",
  otp: "otp-title",
  login: "login-title",
  forgot: "forgot-title",
  profile: "profile-title",
  identity: "identity-title",
  products: "products-title",
  "product-detail": "product-detail-title",
  calculator: "calculator-title",
  "apply-1": "apply1-title",
  "apply-2": "apply2-title",
  "apply-review": "apply-review-title",
  tracking: "tracking-title",
  offer: "offer-title",
  loans: "loans-title",
  pay: "pay-title",
  notifications: "notifications-title",
  support: "support-title"
};

const NAV_FOR_SCREEN = {
  home: "home",
  register: "home",
  otp: "home",
  login: "home",
  forgot: "home",
  profile: "home",
  identity: "home",
  products: "products",
  "product-detail": "products",
  calculator: "products",
  "apply-1": "products",
  "apply-2": "products",
  "apply-review": "products",
  tracking: "loans",
  offer: "loans",
  loans: "loans",
  pay: "loans",
  notifications: "notifications",
  support: "support"
};

function go(screenName, shouldFocus) {
  const target = document.getElementById("screen-" + screenName);
  if (!target) return;
  $all(".screen").forEach(function (s) { s.hidden = true; });
  target.hidden = false;

  const navKey = NAV_FOR_SCREEN[screenName] || "home";
  $all("[data-nav]").forEach(function (link) {
    if (link.getAttribute("data-nav") === navKey) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  });

  const main = $("#app-main");
  if (main) main.scrollTop = 0;

  if (shouldFocus !== false) {
    const titleId = SCREEN_TITLES[screenName];
    const heading = titleId ? document.getElementById(titleId) : target.querySelector("h2");
    if (heading) heading.focus({ preventScroll: true });
  }
}

/* ---------------- Setup / home ---------------- */

function setupStepsDone() {
  let n = 0;
  if (state.accountStarted) n += 1;
  if (state.otpVerified) n += 1;
  if (state.profileSaved) n += 1;
  if (state.docs.id === "verified" && state.docs.income === "verified") n += 1;
  return n;
}

function renderHome() {
  const done = setupStepsDone();
  const label = $("#setup-progress-label");
  const bar = $("#setup-progress");
  const text = $("#setup-progress-text");
  if (label) label.textContent = "Setup: " + done + " of 4 steps done";
  if (bar) bar.value = done;
  if (text) {
    if (done >= 4) {
      text.textContent = "Setup complete (sample). You can browse sample products or open the calculator.";
    } else {
      text.textContent = (4 - done) + " step" + (4 - done === 1 ? "" : "s") + " left. You can leave and return later — your demo answers stay on this device only.";
    }
  }

  const authActions = $("#home-auth-actions");
  if (authActions) {
    authActions.style.display = state.otpVerified ? "none" : "";
  }

  const host = $("#home-next-step");
  if (!host) return;
  host.textContent = "";

  const card = el("div", "card");
  const heading = el("h3", null, "Next step");
  card.appendChild(heading);
  const p = el("p", "muted small");
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "btn btn-primary";

  if (!state.accountStarted && !state.otpVerified) {
    p.textContent = "Create a sample account to see how profile, documents, and applying fit together.";
    btn.textContent = "Start sample setup";
    btn.setAttribute("data-go", "register");
  } else if (!state.otpVerified) {
    p.textContent = "Finish verifying your sample mobile number.";
    btn.textContent = "Enter sample OTP";
    btn.setAttribute("data-go", "otp");
  } else if (!state.profileSaved) {
    p.textContent = "Hi " + state.name + ". Complete your sample profile next.";
    btn.textContent = "Complete sample profile";
    btn.setAttribute("data-go", "profile");
  } else if (!(state.docs.id === "verified" && state.docs.income === "verified")) {
    p.textContent = "Add your sample identity documents. One sample starts as rejected so you can see the re-upload path.";
    btn.textContent = "Open identity documents";
    btn.setAttribute("data-go", "identity");
  } else if (state.loan) {
    const next = nextInstallment(state.loan);
    p.textContent = next
      ? "Your sample loan is active. Next payment: " + money(next.amount - next.paidAmount) + " due " + next.due + "."
      : "Your sample loan is fully paid in this demo.";
    btn.textContent = "View my sample loan";
    btn.setAttribute("data-go", "loans");
  } else if (state.application && state.application.status === "offer") {
    p.textContent = "A sample offer is ready. Check the full total before you accept.";
    btn.textContent = "Review sample offer";
    btn.setAttribute("data-go", "offer");
  } else if (state.application && state.application.status === "submitted") {
    p.textContent = "Your sample application is in. Track its status in plain language.";
    btn.textContent = "Track application";
    btn.setAttribute("data-go", "tracking");
  } else {
    p.textContent = "Setup done. Try the sample calculator — the total is shown before you apply.";
    btn.textContent = "Open sample calculator";
    btn.setAttribute("data-go", "calculator");
  }

  card.appendChild(p);
  card.appendChild(btn);
  host.appendChild(card);
}

/* ---------------- Documents ---------------- */

function renderDocs() {
  renderDoc("id");
  renderDoc("income");
  const done = state.docs.id === "verified" && state.docs.income === "verified";
  const next = $("#identity-next");
  if (next) next.hidden = !done;
}

function renderDoc(key) {
  const badgeEl = $("#doc-" + key + "-badge");
  const verifyBtn = $("[data-doc-verify='" + key + "']");
  const addBtn = $("[data-doc-add='" + key + "']");
  const note = $("#doc-" + key + "-note");
  const rejectedNotice = key === "income" ? $("#doc-income-rejected") : null;
  const status = state.docs[key];
  if (!badgeEl) return;

  if (addBtn) addBtn.hidden = status === "verified";
  if (rejectedNotice) rejectedNotice.hidden = status !== "rejected";

  badgeEl.className = "badge badge-dot";
  if (status === "verified") {
    badgeEl.textContent = "Verified (sample)";
    badgeEl.classList.add("badge-ok");
    if (verifyBtn) verifyBtn.hidden = true;
    if (note) { note.hidden = true; note.textContent = ""; }
  } else if (status === "pending") {
    badgeEl.textContent = "Pending verification (sample)";
    badgeEl.classList.add("badge-warn");
    if (verifyBtn) verifyBtn.hidden = false;
    if (note) {
      note.hidden = false;
      note.textContent = "Sample photo received in this demo only. Staff verification is simulated by the button below.";
    }
  } else if (status === "rejected") {
    badgeEl.textContent = "Rejected — re-upload needed";
    badgeEl.classList.add("badge-danger");
    if (verifyBtn) verifyBtn.hidden = true;
    if (note) { note.hidden = true; note.textContent = ""; }
  } else {
    badgeEl.textContent = "Not started";
    badgeEl.classList.add("badge-warn");
    if (verifyBtn) verifyBtn.hidden = true;
    if (note) { note.hidden = true; note.textContent = ""; }
  }
}

/* ---------------- Products / calculator ---------------- */

function fillTermOptions(select, productKey, selected) {
  if (!select) return;
  const p = PRODUCTS[productKey] || PRODUCTS.salary;
  const current = selected || Number(select.value) || 6;
  select.textContent = "";
  for (let m = p.minMonths; m <= p.maxMonths; m += 1) {
    const opt = document.createElement("option");
    opt.value = String(m);
    opt.textContent = m + " months";
    select.appendChild(opt);
  }
  select.value = String(current >= p.minMonths && current <= p.maxMonths ? current : 6);
}

function selectedCalcProduct() {
  const checked = $('input[name="calc-product"]:checked');
  return checked ? checked.value : "salary";
}

function renderProductDetail(productKey) {
  const p = PRODUCTS[productKey] || PRODUCTS.salary;
  const host = $("#product-detail-body");
  if (!host) return;
  host.textContent = "";

  const card = el("div", "card");
  const head = el("div", "row-head");
  const titleWrap = el("span");
  titleWrap.appendChild(el("span", "title", p.name));
  titleWrap.appendChild(document.createElement("br"));
  titleWrap.appendChild(el("span", "sub", money(p.minAmount) + "\u2013" + money(p.maxAmount) + " \u00B7 " + p.minMonths + "\u2013" + p.maxMonths + " months \u00B7 monthly"));
  head.appendChild(titleWrap);
  const sampleBadge = el("span", "badge badge-sample", "SAMPLE");
  head.appendChild(sampleBadge);
  card.appendChild(head);

  const dl = document.createElement("dl");
  dl.className = "kv";
  const rows = [
    ["Who this sample is for", p.who],
    ["Sample interest", "Flat " + p.sampleMonthlyRatePct.toFixed(2) + "% per month on the amount borrowed"],
    ["Sample processing fee", p.sampleFeePct.toFixed(2) + "% of amount borrowed"],
    ["Documents (sample)", p.docs],
    ["Payment frequency", "Monthly (sample)"]
  ];
  rows.forEach(function (r) {
    dl.appendChild(el("dt", null, r[0]));
    dl.appendChild(el("dd", null, r[1]));
  });
  card.appendChild(dl);
  host.appendChild(card);

  const notice = el("div", "notice notice-warn");
  const np = document.createElement("p");
  np.innerHTML = "<strong>Estimate only \u2014 SAMPLE.</strong> The calculator shows the full total before you apply. Real terms need owner and counsel approval.";
  notice.appendChild(np);
  host.appendChild(notice);

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "btn btn-primary";
  btn.textContent = "Calculate with this sample product";
  btn.setAttribute("data-go", "calculator");
  host.appendChild(btn);
}

function currentCalcQuote() {
  const key = selectedCalcProduct();
  const amount = parseAmount($("#calc-amount").value);
  const months = Number($("#calc-term").value || 6);
  return computeQuote(key, isNaN(amount) ? 0 : amount, months);
}

function renderCalc() {
  const key = selectedCalcProduct();
  const p = PRODUCTS[key];
  const range = $("#calc-range");
  if (range) range.textContent = p.name + " sample range: " + money(p.minAmount) + "\u2013" + money(p.maxAmount) + ".";
  const q = currentCalcQuote();
  const set = function (id, text) { const n = $(id); if (n) n.textContent = text; };
  set("#calc-principal", money(q.principal));
  set("#calc-interest", money(q.interest));
  set("#calc-fee", money(q.fee));
  set("#calc-total", money(q.total));
  set("#calc-monthly", money(q.monthly));
  set("#calc-months-text", String(q.months));
}

function calcAmountValid(q) {
  const p = PRODUCTS[q.productKey];
  return q.principal >= p.minAmount && q.principal <= p.maxAmount;
}

/* ---------------- Application / tracking / offer ---------------- */

function applicationQuoteFromForm() {
  const key = $("#apply-product").value || "salary";
  const amount = parseAmount($("#apply-amount").value);
  const months = Number($("#apply-term").value || 6);
  return computeQuote(key, isNaN(amount) ? 0 : amount, months);
}

function syncApplyFieldsFromCalc() {
  const q = currentCalcQuote();
  $("#apply-product").value = q.productKey;
  fillTermOptions($("#apply-term"), q.productKey, q.months);
  $("#apply-term").value = String(q.months);
  $("#apply-amount").value = String(Math.round(q.principal));
}

function renderReview() {
  const q = applicationQuoteFromForm();
  const set = function (id, text) { const n = $(id); if (n) n.textContent = text; };
  set("#review-product", q.productName + " (SAMPLE)");
  set("#review-principal", money(q.principal));
  set("#review-interest", money(q.interest));
  set("#review-fee", money(q.fee));
  set("#review-term", q.months + " months");
  set("#review-total", money(q.total));
  set("#review-monthly", money(q.monthly));
  return q;
}

function statusTimeline(application) {
  const steps = [
    { title: "Submitted", desc: "We received your sample application." },
    { title: "Checking your details", desc: "Staff would verify documents and assess the sample application." },
    { title: "Offer issued", desc: "Check the full cost and schedule before you accept." },
    { title: "Accepted \u2014 loan active", desc: "Only after you accept would disbursement be prepared in the real app." }
  ];
  let currentIndex = 0;
  if (!application) currentIndex = -1;
  else if (application.status === "submitted") currentIndex = 1;
  else if (application.status === "offer") currentIndex = 2;
  else if (application.status === "active") currentIndex = 3;

  const ol = el("ol", "timeline");
  steps.forEach(function (s, i) {
    const li = el("li");
    if (application && i < currentIndex) li.className = "is-done";
    if (application && i === currentIndex) li.className = "is-next";
    if (application && application.status === "active" && i === 3) li.className = "is-done";
    const dot = el("span", "dot");
    dot.setAttribute("aria-hidden", "true");
    if (li.className === "is-done") dot.textContent = "\u2713";
    li.appendChild(dot);
    const wrap = el("span");
    wrap.appendChild(el("span", "step-title", s.title));
    wrap.appendChild(el("span", "step-desc", s.desc));
    li.appendChild(wrap);
    ol.appendChild(li);
  });
  return ol;
}

function demoControlBox(text, buttonLabel, handler) {
  const box = el("div", "demo-control");
  const t = el("p", "small");
  const strong = el("strong", null, "Demo control (simulated staff action): ");
  t.appendChild(strong);
  t.appendChild(document.createTextNode(text));
  box.appendChild(t);
  const b = document.createElement("button");
  b.type = "button";
  b.className = "btn btn-secondary";
  b.textContent = buttonLabel;
  b.addEventListener("click", handler);
  box.appendChild(b);
  return box;
}

function renderTracking() {
  const host = $("#tracking-body");
  if (!host) return;
  host.textContent = "";
  const app = state.application;

  if (!app) {
    const card = el("div", "card empty-state");
    card.appendChild(el("h3", null, "No sample application yet"));
    card.appendChild(el("p", null, "When you submit the demo application, you can follow each step here in plain language."));
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn-primary";
    b.textContent = "Start a sample application";
    b.setAttribute("data-go", "calculator");
    card.appendChild(b);
    host.appendChild(card);
    return;
  }

  const summary = el("div", "card");
  summary.appendChild(el("h3", null, app.ref + " \u00B7 " + app.productName));
  const dl = document.createElement("dl");
  dl.className = "kv";
  [
    ["Amount", money(app.principal)],
    ["Total to pay (sample)", money(app.total)],
    ["Submitted", app.date],
    ["Status", plainStatus(app.status)]
  ].forEach(function (r) {
    dl.appendChild(el("dt", null, r[0]));
    dl.appendChild(el("dd", null, r[1]));
  });
  summary.appendChild(dl);
  host.appendChild(summary);

  if (app.status === "declined") {
    const n = el("div", "notice notice-error");
    n.appendChild(el("p", null, "You declined the sample offer. No loan was created. You can apply again when ready."));
    host.appendChild(n);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn-primary";
    b.textContent = "Apply again (sample)";
    b.addEventListener("click", function () { state.application = null; saveState(); renderAll(); go("calculator"); });
    host.appendChild(b);
    return;
  }

  if (app.status === "expired") {
    const n = el("div", "notice notice-warn");
    const p = document.createElement("p");
    p.innerHTML = "<strong>Sample offer expired.</strong> If you do nothing, an offer expires and you can re-apply. No loan was created.";
    n.appendChild(p);
    host.appendChild(n);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn-primary";
    b.textContent = "Re-apply (sample)";
    b.addEventListener("click", function () { state.application = null; saveState(); renderAll(); go("calculator"); });
    host.appendChild(b);
    return;
  }

  host.appendChild(statusTimeline(app));

  if (app.status === "submitted") {
    host.appendChild(demoControlBox(
      "In the real app, staff would check documents here. This button moves your sample to an issued offer.",
      "Simulate staff: issue sample offer",
      function () {
        state.application.status = "offer";
        addNotification("Sample offer ready", "Check the full total and schedule before you accept.");
        saveState(); renderAll(); go("offer");
      }
    ));
  }

  if (app.status === "offer") {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn-primary";
    b.textContent = "Review sample offer";
    b.setAttribute("data-go", "offer");
    host.appendChild(b);
  }

  if (app.status === "active") {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn-primary";
    b.textContent = "View my sample loan";
    b.setAttribute("data-go", "loans");
    host.appendChild(b);
  }
}

function plainStatus(status) {
  if (status === "submitted") return "Submitted \u2014 checking";
  if (status === "offer") return "Offer issued \u2014 waiting for you";
  if (status === "active") return "Accepted \u2014 loan active (sample)";
  if (status === "declined") return "Declined by borrower (sample)";
  if (status === "expired") return "Expired (sample)";
  return status || "Not started";
}

function scheduleTable(host, quoteLike) {
  const wrap = el("div", "table-wrap");
  const table = document.createElement("table");
  const caption = el("caption", null, "Payment schedule (sample, monthly)");
  table.appendChild(caption);
  const thead = document.createElement("thead");
  const hr = document.createElement("tr");
  ["#", "Due date", "Amount"].forEach(function (h) {
    const th = el("th", h === "Amount" ? "money" : null, h);
    th.setAttribute("scope", "col");
    hr.appendChild(th);
  });
  thead.appendChild(hr);
  table.appendChild(thead);
  const tbody = document.createElement("tbody");
  const rows = buildInstallments(quoteLike, today());
  rows.forEach(function (r) {
    const tr = document.createElement("tr");
    tr.appendChild(el("td", null, String(r.n)));
    tr.appendChild(el("td", null, r.due));
    tr.appendChild(el("td", "money", money(r.amount)));
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  wrap.appendChild(table);
  host.appendChild(wrap);
}

function renderOffer() {
  const host = $("#offer-body");
  if (!host) return;
  host.textContent = "";
  const app = state.application;

  if (!app || app.status !== "offer") {
    const card = el("div", "card empty-state");
    card.appendChild(el("h3", null, "No sample offer yet"));
    card.appendChild(el("p", null, app ? "Your application is still being checked in this demo. Use the tracking screen to move it forward." : "After you submit a sample application and staff issue an offer, it will appear here with the full schedule."));
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn-primary";
    b.textContent = app ? "Go to tracking" : "See sample products";
    b.setAttribute("data-go", app ? "tracking" : "products");
    card.appendChild(b);
    host.appendChild(card);
    return;
  }

  const warn = el("div", "notice notice-warn");
  warn.innerHTML = "<p><strong>SAMPLE offer \u2014 not a real agreement.</strong> Check the total and every payment date before accepting. Sample offer expires in 7 days.</p>";
  host.appendChild(warn);

  const card = el("div", "card");
  card.appendChild(el("h3", null, app.productName + " (SAMPLE)"));
  const dl = document.createElement("dl");
  dl.className = "kv";
  [
    ["You borrow", money(app.principal)],
    ["Sample interest (flat)", money(app.interest)],
    ["Sample processing fee", money(app.fee)]
  ].forEach(function (r) {
    dl.appendChild(el("dt", null, r[0]));
    dl.appendChild(el("dd", "money", r[1]));
  });
  card.appendChild(dl);
  host.appendChild(card);

  const totalBox = el("div", "total-payable");
  totalBox.appendChild(el("span", "label", "Total you would pay (sample)"));
  totalBox.appendChild(el("span", "amount money", money(app.total)));
  totalBox.appendChild(document.createElement("br"));
  const sub = el("span", "muted small", "About " + money(app.monthly) + " per month for " + app.months + " months. Last payment adjusts for rounding.");
  totalBox.appendChild(sub);
  host.appendChild(totalBox);

  scheduleTable(host, app);

  const form = document.createElement("form");
  form.method = "post";
  form.action = "#offer";
  form.noValidate = true;
  const field = el("div", "field");
  const label = el("label", "check-row");
  const cb = document.createElement("input");
  cb.type = "checkbox";
  cb.id = "offer-ack";
  cb.name = "acknowledge";
  const span = el("span");
  span.textContent = "I checked the total above and I understand this is a sample offer simulation, not a real loan agreement.";
  label.appendChild(cb);
  label.appendChild(span);
  field.appendChild(label);
  const err = el("span", "error-text", "Please tick the box to confirm you checked the total.");
  err.id = "offer-ack-error";
  err.hidden = true;
  field.appendChild(err);
  form.appendChild(field);

  const acceptBtn = document.createElement("button");
  acceptBtn.type = "submit";
  acceptBtn.className = "btn btn-primary";
  acceptBtn.id = "offer-accept";
  acceptBtn.textContent = "Accept sample offer \u2014 total " + money(app.total);
  acceptBtn.disabled = true;
  form.appendChild(acceptBtn);

  const declineBtn = document.createElement("button");
  declineBtn.type = "button";
  declineBtn.className = "btn btn-secondary";
  declineBtn.style.marginTop = "0.6rem";
  declineBtn.textContent = "Decline this sample offer";
  declineBtn.addEventListener("click", function () {
    state.application.status = "declined";
    addNotification("Sample offer declined", "No loan was created. You can apply again in the demo.");
    saveState(); renderAll(); announce("Sample offer declined. No loan was created.");
    go("tracking");
  });
  form.appendChild(declineBtn);

  cb.addEventListener("change", function () {
    acceptBtn.disabled = !cb.checked;
    err.hidden = cb.checked;
    cb.setAttribute("aria-invalid", cb.checked ? "false" : "true");
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!cb.checked) {
      err.hidden = false;
      cb.setAttribute("aria-invalid", "true");
      cb.focus();
      return;
    }
    acceptOffer();
  });

  host.appendChild(form);

  host.appendChild(demoControlBox(
    "If a borrower does nothing, a real offer would expire. This button shows that path.",
    "Simulate offer expiring (demo)",
    function () {
      state.application.status = "expired";
      addNotification("Sample offer expired", "No loan was created. You can re-apply in the demo.");
      saveState(); renderAll(); announce("Sample offer expired. No loan was created.");
      go("tracking");
    }
  ));
}

function acceptOffer() {
  const app = state.application;
  if (!app) return;
  const start = today();
  state.loan = {
    ref: "SAMPLE-LOAN-001",
    productKey: app.productKey,
    productName: app.productName,
    principal: app.principal,
    interest: app.interest,
    fee: app.fee,
    total: app.total,
    months: app.months,
    monthly: app.monthly,
    startDate: formatDate(start),
    installments: buildInstallments(app, start)
  };
  app.status = "active";
  addNotification("Sample loan active", "Simulated disbursement only \u2014 no real money moved. Your first sample payment is due in one month.");
  saveState();
  renderAll();
  announce("Sample offer accepted. Your sample loan is now active.");
  go("loans");
}

/* ---------------- Loans / payments ---------------- */

function loanPaidTotal(loan) {
  if (!loan) return 0;
  return round2(loan.installments.reduce(function (s, r) { return s + r.paidAmount; }, 0));
}

function loanRemaining(loan) {
  if (!loan) return 0;
  return round2(loan.total - loanPaidTotal(loan));
}

function nextInstallment(loan) {
  if (!loan) return null;
  for (let i = 0; i < loan.installments.length; i += 1) {
    if (loan.installments[i].paidAmount < loan.installments[i].amount) return loan.installments[i];
  }
  return null;
}

function renderLoans() {
  const host = $("#loans-body");
  if (!host) return;
  host.textContent = "";
  const loan = state.loan;

  if (!loan) {
    const card = el("div", "card empty-state");
    card.appendChild(el("h3", null, "No active sample loan yet"));
    card.appendChild(el("p", null, "Finish the sample application, review the offer total, and accept it. Your loan and schedule will appear here."));
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn-primary";
    b.textContent = "Start with sample products";
    b.setAttribute("data-go", "products");
    card.appendChild(b);
    host.appendChild(card);
    renderPaymentHistory(host);
    return;
  }

  const remaining = loanRemaining(loan);
  const paid = loanPaidTotal(loan);
  const next = nextInstallment(loan);

  const summary = el("div", "card");
  const head = el("div", "row-head");
  const titleWrap = el("span");
  titleWrap.appendChild(el("span", "title", loan.productName + " (SAMPLE)"));
  titleWrap.appendChild(document.createElement("br"));
  titleWrap.appendChild(el("span", "sub", loan.ref + " \u00B7 started " + loan.startDate));
  head.appendChild(titleWrap);
  head.appendChild(badge(remaining <= 0 ? "Fully paid (sample)" : "Active (sample)", remaining <= 0 ? "badge-ok" : "badge-warn"));
  summary.appendChild(head);
  const dl = document.createElement("dl");
  dl.className = "kv";
  [
    ["Amount borrowed", money(loan.principal)],
    ["Total to pay (sample)", money(loan.total)],
    ["Paid so far (sample)", money(paid)],
    ["Remaining balance", money(remaining)],
    ["Next due", next ? next.due + " \u00B7 " + money(round2(next.amount - next.paidAmount)) : "None \u2014 finished"]
  ].forEach(function (r) {
    dl.appendChild(el("dt", null, r[0]));
    dl.appendChild(el("dd", "money", r[1]));
  });
  summary.appendChild(dl);
  host.appendChild(summary);

  const payoff = el("div", "notice notice-neutral");
  payoff.innerHTML = "<p><strong>Payoff quote (sample):</strong> " + money(remaining) + " remaining. Real early-settlement rebates are not decided yet (D-07), so no rebate is applied in this demo.</p>";
  host.appendChild(payoff);

  const wrap = el("div", "table-wrap");
  const table = document.createElement("table");
  table.appendChild(el("caption", null, "Your schedule"));
  const thead = document.createElement("thead");
  const hr = document.createElement("tr");
  ["#", "Due date", "Amount", "Status"].forEach(function (h, idx) {
    const th = el("th", idx === 2 ? "money" : null, h);
    th.setAttribute("scope", "col");
    hr.appendChild(th);
  });
  thead.appendChild(hr);
  table.appendChild(thead);
  const tbody = document.createElement("tbody");
  loan.installments.forEach(function (r) {
    const left = round2(r.amount - r.paidAmount);
    let status = "Upcoming";
    let kind = "";
    if (left <= 0) { status = "Paid"; kind = "badge-ok"; }
    else if (r.paidAmount > 0) { status = "Partly paid \u00B7 " + money(left) + " left"; kind = "badge-warn"; }
    else if (next && r.n === next.n) { status = "Due next"; kind = "badge-warn"; }
    const tr = document.createElement("tr");
    tr.appendChild(el("td", null, String(r.n)));
    tr.appendChild(el("td", null, r.due));
    tr.appendChild(el("td", "money", money(r.amount)));
    const td = document.createElement("td");
    td.appendChild(badge(status, kind));
    tr.appendChild(td);
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  wrap.appendChild(table);
  host.appendChild(wrap);

  if (remaining > 0) {
    const payBtn = document.createElement("button");
    payBtn.type = "button";
    payBtn.className = "btn btn-primary";
    payBtn.textContent = "Pay next installment (simulated)";
    payBtn.setAttribute("data-go", "pay");
    host.appendChild(payBtn);
  }

  renderPaymentHistory(host);
}

function renderPaymentHistory(host) {
  const section = el("div");
  section.style.marginTop = "1.2rem";
  section.appendChild(el("h3", null, "Payment history & receipts (sample)"));
  if (!state.payments.length) {
    section.appendChild(el("p", "muted small", "No sample payments yet. Receipts will appear here after a simulated verified payment."));
    host.appendChild(section);
    return;
  }
  const ul = el("ul", "list-reset");
  state.payments.slice().reverse().forEach(function (pay) {
    const li = el("li");
    const head = el("div", "row-head");
    const left = el("span");
    left.appendChild(el("span", "title", pay.ref));
    left.appendChild(document.createElement("br"));
    left.appendChild(el("span", "sub", pay.date + " \u00B7 verified (simulated)"));
    head.appendChild(left);
    head.appendChild(el("span", "money", money(pay.amount)));
    li.appendChild(head);
    const detail = el("p", "small muted", pay.allocationText);
    li.appendChild(detail);
    ul.appendChild(li);
  });
  section.appendChild(ul);
  host.appendChild(section);
}

let payScreenshotAttached = false;

function renderPay() {
  const host = $("#pay-body");
  if (!host) return;
  host.textContent = "";
  const loan = state.loan;

  if (!loan) {
    const card = el("div", "card empty-state");
    card.appendChild(el("h3", null, "No sample loan to pay yet"));
    card.appendChild(el("p", null, "Accept a sample offer first. Then payment instructions and your reference will appear here."));
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn-primary";
    b.textContent = "See sample products";
    b.setAttribute("data-go", "products");
    card.appendChild(b);
    host.appendChild(card);
    return;
  }

  const next = nextInstallment(loan);
  const remaining = loanRemaining(loan);
  if (!next || remaining <= 0) {
    const n = el("div", "notice notice-ok");
    n.appendChild(el("p", null, "This sample loan is fully paid. Thank you \u2014 in this demo there is nothing more to pay."));
    host.appendChild(n);
    renderPaymentHistory(host);
    return;
  }

  const nextLeft = round2(next.amount - next.paidAmount);
  const refCode = "SAMPLE-PAY-REF-001";

  const instructions = el("div", "card");
  instructions.appendChild(el("h3", null, "How to pay (simulated)"));
  const ol = document.createElement("ol");
  [
    "Use reference " + refCode + " with your chosen payment channel (simulated \u2014 no real provider is connected).",
    "Pay " + money(nextLeft) + " for installment " + next.n + ", due " + next.due + ", or enter a different amount below.",
    "A screenshot alone does not prove payment. Wait for verified confirmation and your receipt."
  ].forEach(function (step) {
    ol.appendChild(el("li", null, step));
  });
  ol.style.marginBottom = "0";
  instructions.appendChild(ol);
  host.appendChild(instructions);

  const form = document.createElement("form");
  form.method = "post";
  form.action = "#pay";
  form.noValidate = true;

  const field = el("div", "field");
  const label = el("label", null, "Amount to pay (sample) ");
  label.setAttribute("for", "pay-amount");
  label.appendChild(el("span", null, "*")).setAttribute("aria-hidden", "true");
  const input = document.createElement("input");
  input.type = "text";
  input.id = "pay-amount";
  input.name = "amount";
  input.inputMode = "decimal";
  input.required = true;
  input.value = nextLeft.toFixed(2);
  input.setAttribute("aria-describedby", "pay-amount-error pay-remaining");
  field.appendChild(label);
  field.appendChild(input);
  const hint = el("span", "hint", "Remaining balance: " + money(remaining) + ". You may pay part of an installment in this demo.");
  hint.id = "pay-remaining";
  field.appendChild(hint);
  const err = el("span", "error-text", "Enter an amount greater than 0 and not more than the remaining balance.");
  err.id = "pay-amount-error";
  err.hidden = true;
  field.appendChild(err);
  form.appendChild(field);

  const shotBtn = document.createElement("button");
  shotBtn.type = "button";
  shotBtn.className = "btn btn-secondary";
  shotBtn.textContent = "Attach payment screenshot (demo)";
  form.appendChild(shotBtn);

  const shotMsg = el("div", "notice notice-warn");
  shotMsg.hidden = true;
  shotMsg.style.marginTop = "0.8rem";
  form.appendChild(shotMsg);

  shotBtn.addEventListener("click", function () {
    payScreenshotAttached = true;
    shotMsg.hidden = false;
    shotMsg.textContent = "";
    const p = document.createElement("p");
    p.innerHTML = "<strong>Screenshot received (demo only).</strong> This does <strong>not</strong> mark your loan as paid. Staff or the provider must verify the payment first.";
    shotMsg.appendChild(p);
    announce("Screenshot attached in demo. This does not mark the payment as paid.");
  });

  const submitBtn = document.createElement("button");
  submitBtn.type = "submit";
  submitBtn.className = "btn btn-primary";
  submitBtn.style.marginTop = "0.8rem";
  submitBtn.textContent = "Simulate verified payment of " + money(nextLeft);
  input.addEventListener("input", function () {
    const amt = parseAmount(input.value);
    submitBtn.textContent = "Simulate verified payment of " + (isNaN(amt) ? money(0) : money(amt));
    err.hidden = true;
    input.setAttribute("aria-invalid", "false");
  });
  form.appendChild(submitBtn);

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    const amt = round2(parseAmount(input.value));
    if (isNaN(amt) || amt <= 0 || amt > remaining) {
      err.hidden = false;
      input.setAttribute("aria-invalid", "true");
      input.focus();
      announce("Check the payment amount. It must be greater than zero and not more than the remaining balance.");
      return;
    }
    postSimulatedPayment(amt);
  });

  host.appendChild(form);

  const demoNote = el("div", "demo-control");
  demoNote.style.marginTop = "1rem";
  demoNote.innerHTML = "<p class=\"small\"><strong>Demo control:</strong> the button above simulates a verified provider webhook. In production, payments post only after signature-verified webhook or authorized manual verification.</p>";
  host.appendChild(demoNote);
}

function postSimulatedPayment(amount) {
  const loan = state.loan;
  if (!loan) return;
  let left = round2(amount);
  const allocations = [];
  for (let i = 0; i < loan.installments.length && left > 0; i += 1) {
    const inst = loan.installments[i];
    const due = round2(inst.amount - inst.paidAmount);
    if (due <= 0) continue;
    const applied = Math.min(due, left);
    inst.paidAmount = round2(inst.paidAmount + applied);
    left = round2(left - applied);
    allocations.push("Installment " + inst.n + ": " + money(applied));
  }
  state.paymentSeq += 1;
  const ref = "SAMPLE-PAY-" + String(1000 + state.paymentSeq);
  state.payments.push({
    ref: ref,
    date: formatDate(today()),
    amount: round2(amount),
    allocationText: allocations.join(" \u00B7 ") + (payScreenshotAttached ? " \u00B7 screenshot attached (not used as proof)" : ""),
    screenshotAttached: payScreenshotAttached
  });
  payScreenshotAttached = false;
  addNotification("Sample payment verified", money(amount) + " posted in this demo. Receipt " + ref + " is in My loans.");
  saveState();
  renderAll();
  announce("Simulated verified payment posted. Receipt " + ref + ".");
  go("loans");
}

/* ---------------- Notifications / support ---------------- */

function addNotification(title, body) {
  state.notifications.unshift({
    id: Date.now(),
    title: title,
    body: body,
    read: false,
    date: formatDate(today())
  });
}

function renderNotifications() {
  const host = $("#notifications-body");
  if (!host) return;
  host.textContent = "";

  const unread = state.notifications.filter(function (n) { return !n.read; }).length;
  const badgeEl = $("#nav-notif-badge");
  if (badgeEl) {
    badgeEl.hidden = unread === 0;
    badgeEl.textContent = String(unread);
  }

  if (!state.notifications.length) {
    const card = el("div", "card empty-state");
    card.appendChild(el("h3", null, "No notifications"));
    card.appendChild(el("p", null, "Sample updates about your application and payments will appear here."));
    host.appendChild(card);
    return;
  }

  const ul = el("ul", "list-reset");
  state.notifications.forEach(function (n) {
    const li = el("li");
    const head = el("div", "row-head");
    const left = el("span");
    left.appendChild(el("span", "title", n.title));
    left.appendChild(document.createElement("br"));
    left.appendChild(el("span", "sub", n.date));
    head.appendChild(left);
    head.appendChild(badge(n.read ? "Read" : "Unread", n.read ? "badge-ok" : "badge-warn"));
    li.appendChild(head);
    li.appendChild(el("p", "small muted", n.body));
    if (!n.read) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn btn-secondary";
      b.textContent = "Mark as read";
      b.addEventListener("click", function () {
        n.read = true;
        saveState();
        renderNotifications();
      });
      li.appendChild(b);
    }
    ul.appendChild(li);
  });
  host.appendChild(ul);
}

function renderTickets() {
  const host = $("#tickets-body");
  if (!host) return;
  host.textContent = "";
  host.appendChild(el("h3", null, "Your demo tickets"));
  if (!state.tickets.length) {
    host.appendChild(el("p", "muted small", "No demo tickets yet."));
    return;
  }
  const ul = el("ul", "list-reset");
  state.tickets.slice().reverse().forEach(function (t) {
    const li = el("li");
    li.appendChild(el("span", "title", t.category));
    li.appendChild(document.createElement("br"));
    li.appendChild(el("span", "sub", t.date + " \u00B7 Demo only \u2014 not sent"));
    const p = el("p", "small", t.message);
    p.style.marginTop = "0.4rem";
    li.appendChild(p);
    ul.appendChild(li);
  });
  host.appendChild(ul);
}

/* ---------------- Rendering root ---------------- */

function renderAll() {
  renderHome();
  renderDocs();
  renderCalc();
  renderTracking();
  renderOffer();
  renderLoans();
  renderPay();
  renderNotifications();
  renderTickets();
}

/* ---------------- Validation helpers ---------------- */

function setFieldError(input, errorId, hasError) {
  const err = document.getElementById(errorId);
  if (err) err.hidden = !hasError;
  if (input) input.setAttribute("aria-invalid", hasError ? "true" : "false");
  return !hasError;
}

function validateRequiredField(input, errorId, isValid) {
  return setFieldError(input, errorId, !isValid);
}

/* ---------------- Wiring ---------------- */

function init() {
  /* Term selects */
  fillTermOptions($("#calc-term"), "salary", 6);
  fillTermOptions($("#apply-term"), "salary", 6);

  /* Restore draft profile if present */
  if (state.draftProfile) {
    const d = state.draftProfile;
    if (d.name) $("#profile-name").value = d.name;
    if (d.address) $("#profile-address").value = d.address;
    if (d.income) $("#profile-income").value = d.income;
    if (d.workType) {
      const r = $('input[name="work-type"][value="' + d.workType + '"]');
      if (r) r.checked = true;
    }
    if (d.name) $("#reg-name").value = d.name;
  }
  if (state.draftApplication) {
    const a = state.draftApplication;
    if (a.productKey) $("#apply-product").value = a.productKey;
    fillTermOptions($("#apply-term"), a.productKey || "salary", a.months || 6);
    if (a.amount) $("#apply-amount").value = a.amount;
    if (a.months) $("#apply-term").value = String(a.months);
    if (a.purpose) $("#apply-purpose").value = a.purpose;
  }

  renderAll();

  /* Generic navigation */
  document.addEventListener("click", function (e) {
    const goBtn = e.target.closest ? e.target.closest("[data-go]") : null;
    if (goBtn) {
      const dest = goBtn.getAttribute("data-go");
      if (dest === "calculator" && state.application && state.application.status === "offer") {
        /* Calculator is always available as a preview; navigation is fine. */
      }
      go(dest);
      return;
    }
    const productBtn = e.target.closest ? e.target.closest("[data-product-open]") : null;
    if (productBtn) {
      openProduct(productBtn.getAttribute("data-product-open"));
      return;
    }
    const docAdd = e.target.closest ? e.target.closest("[data-doc-add]") : null;
    if (docAdd) {
      const key = docAdd.getAttribute("data-doc-add");
      state.docs[key] = "pending";
      saveState();
      renderDocs();
      renderHome();
      announce("Sample document received. It is pending simulated verification.");
      return;
    }
    const docVerify = e.target.closest ? e.target.closest("[data-doc-verify]") : null;
    if (docVerify) {
      const key = docVerify.getAttribute("data-doc-verify");
      state.docs[key] = "verified";
      saveState();
      renderDocs();
      renderHome();
      announce("Sample document verified in this demo.");
    }
  });

  $all("[data-nav]").forEach(function (link) {
    link.addEventListener("click", function (e) {
      e.preventDefault();
      go(link.getAttribute("data-nav"));
    });
  });

  function openProduct(key) {
    const radio = $('input[name="calc-product"][value="' + key + '"]');
    if (radio) radio.checked = true;
    fillTermOptions($("#calc-term"), key, 6);
    renderCalc();
    renderProductDetail(key);
    go("product-detail");
  }

  /* Calculator */
  $all('input[name="calc-product"]').forEach(function (r) {
    r.addEventListener("change", function () {
      fillTermOptions($("#calc-term"), selectedCalcProduct(), 6);
      $("#calc-amount-error").hidden = true;
      renderCalc();
    });
  });
  $("#calc-amount").addEventListener("input", function () {
    $("#calc-amount-error").hidden = true;
    $("#calc-amount").setAttribute("aria-invalid", "false");
    renderCalc();
  });
  $("#calc-term").addEventListener("change", renderCalc);
  $("#calc-form").addEventListener("submit", function (e) { e.preventDefault(); });

  $("#calc-apply").addEventListener("click", function () {
    const q = currentCalcQuote();
    if (!calcAmountValid(q)) {
      const input = $("#calc-amount");
      $("#calc-amount-error").hidden = false;
      input.setAttribute("aria-invalid", "true");
      input.focus();
      announce("That amount is outside the sample range for this product.");
      return;
    }
    syncApplyFieldsFromCalc();
    saveApplicationDraft();
    go("apply-1");
  });

  /* Registration */
  $("#register-form").addEventListener("submit", function (e) {
    e.preventDefault();
    const name = $("#reg-name");
    const mobile = $("#reg-mobile");
    const password = $("#reg-password");
    let ok = true;
    ok = validateRequiredField(name, "reg-name-error", name.value.trim().length >= 2) && ok;
    ok = validateRequiredField(mobile, "reg-mobile-error", /^09[0-9]{9}$/.test(mobile.value.trim())) && ok;
    ok = validateRequiredField(password, "reg-password-error", password.value.length >= 8) && ok;
    if (!ok) {
      const firstInvalid = $(".field input[aria-invalid='true']", $("#screen-register"));
      if (firstInvalid) firstInvalid.focus();
      announce("Please check the highlighted fields.");
      return;
    }
    state.name = name.value.trim();
    state.accountStarted = true;
    $("#profile-name").value = state.name;
    saveState();
    renderHome();
    $("#otp-input").value = "";
    $("#otp-error").hidden = true;
    go("otp");
  });

  /* OTP */
  let otpAttempts = 0;
  $("#otp-form").addEventListener("submit", function (e) {
    e.preventDefault();
    const input = $("#otp-input");
    const err = $("#otp-error");
    if (input.value.trim() === DEMO_OTP) {
      state.otpVerified = true;
      state.accountStarted = true;
      saveState();
      renderAll();
      announce("Sample mobile verified. Welcome, " + state.name + ".");
      go("profile");
    } else {
      otpAttempts += 1;
      err.hidden = false;
      input.setAttribute("aria-invalid", "true");
      const attemptsText = $("#otp-attempts-text");
      if (attemptsText) {
        attemptsText.textContent = otpAttempts >= 3
          ? "That was attempt " + otpAttempts + ". In the real app you would need to wait or resend a code. Demo: tap Resend sample code to try again \u2014 the demo code is still 123456."
          : "Attempt " + otpAttempts + ". Check the code and try again. Demo code is 123456.";
      }
      input.focus();
      input.select();
    }
  });
  $("#otp-input").addEventListener("input", function () {
    $("#otp-error").hidden = true;
    $("#otp-input").setAttribute("aria-invalid", "false");
  });
  $("#otp-resend").addEventListener("click", function () {
    otpAttempts = 0;
    $("#otp-input").value = "";
    $("#otp-error").hidden = true;
    $("#otp-attempts-text").textContent = "New sample code sent (simulated). Demo code is still 123456.";
    announce("Sample code resent in this demo.");
    $("#otp-input").focus();
  });

  /* Login / forgot */
  $("#login-form").addEventListener("submit", function (e) {
    e.preventDefault();
    const mobile = $("#login-mobile");
    const password = $("#login-password");
    let ok = true;
    ok = validateRequiredField(mobile, "login-mobile-error", /^09[0-9]{9}$/.test(mobile.value.trim())) && ok;
    ok = validateRequiredField(password, "login-error", password.value.trim().length > 0) && ok;
    if (!ok) {
      const firstInvalid = $(".field input[aria-invalid='true']", $("#screen-login"));
      if (firstInvalid) firstInvalid.focus();
      return;
    }
    state.accountStarted = true;
    state.otpVerified = true;
    saveState();
    renderAll();
    announce("Signed in to the sample demo.");
    go("home");
  });
  $("#forgot-form").addEventListener("submit", function (e) {
    e.preventDefault();
    const mobile = $("#forgot-mobile");
    if (!/^09[0-9]{9}$/.test(mobile.value.trim())) {
      mobile.setAttribute("aria-invalid", "true");
      mobile.focus();
      return;
    }
    mobile.setAttribute("aria-invalid", "false");
    $("#forgot-result").hidden = false;
    announce("Demo reset code sent (simulated).");
  });

  /* Profile */
  function saveProfileDraft() {
    const work = $('input[name="work-type"]:checked');
    state.draftProfile = {
      name: $("#profile-name").value,
      address: $("#profile-address").value,
      income: $("#profile-income").value,
      workType: work ? work.value : "Salaried"
    };
    if (state.draftProfile.name.trim()) state.name = state.draftProfile.name.trim();
    saveState();
  }
  $all("#profile-form input, #profile-form textarea").forEach(function (n) {
    n.addEventListener("input", saveProfileDraft);
    n.addEventListener("change", saveProfileDraft);
  });
  $("#profile-form").addEventListener("submit", function (e) {
    e.preventDefault();
    const name = $("#profile-name");
    const address = $("#profile-address");
    const income = $("#profile-income");
    const incomeNum = parseAmount(income.value);
    let ok = true;
    ok = validateRequiredField(name, null, name.value.trim().length >= 2) && ok;
    ok = validateRequiredField(address, null, address.value.trim().length >= 4) && ok;
    ok = validateRequiredField(income, null, !isNaN(incomeNum) && incomeNum > 0) && ok;
    if (!ok) {
      announce("Please check your profile fields.");
      const firstInvalid = $("input[aria-invalid='true'], textarea[aria-invalid='true']", $("#screen-profile"));
      if (firstInvalid) firstInvalid.focus();
      return;
    }
    saveProfileDraft();
    state.profileSaved = true;
    saveState();
    renderHome();
    announce("Sample profile saved.");
    go("identity");
  });

  /* Application */
  function saveApplicationDraft() {
    state.draftApplication = {
      productKey: $("#apply-product").value,
      amount: $("#apply-amount").value,
      months: Number($("#apply-term").value || 6),
      purpose: $("#apply-purpose").value
    };
    saveState();
  }
  $("#apply-product").addEventListener("change", function () {
    fillTermOptions($("#apply-term"), $("#apply-product").value, 6);
    $("#apply-amount-error").hidden = true;
    saveApplicationDraft();
  });
  $all("#apply-1-form input, #apply-1-form select").forEach(function (n) {
    n.addEventListener("change", saveApplicationDraft);
    n.addEventListener("input", saveApplicationDraft);
  });

  $("#apply1-form").addEventListener("submit", function (e) {
    e.preventDefault();
    const amountInput = $("#apply-amount");
    const q = applicationQuoteFromForm();
    const p = PRODUCTS[q.productKey];
    if (!(q.principal >= p.minAmount && q.principal <= p.maxAmount)) {
      $("#apply-amount-error").hidden = false;
      amountInput.setAttribute("aria-invalid", "true");
      amountInput.focus();
      announce("Enter an amount inside the sample range for this product.");
      return;
    }
    amountInput.setAttribute("aria-invalid", "false");
    saveApplicationDraft();
    go("apply-2");
  });

  $("#apply2-form").addEventListener("submit", function (e) {
    e.preventDefault();
    renderReview();
    go("apply-review");
  });

  $("#review-ack").addEventListener("change", function () {
    $("#review-ack-error").hidden = this.checked;
    this.setAttribute("aria-invalid", this.checked ? "false" : "true");
  });

  $("#apply-review-form").addEventListener("submit", function (e) {
    e.preventDefault();
    const ack = $("#review-ack");
    if (!ack.checked) {
      $("#review-ack-error").hidden = false;
      ack.setAttribute("aria-invalid", "true");
      ack.focus();
      return;
    }
    const q = renderReview();
    state.application = {
      ref: "SAMPLE-APP-001",
      productKey: q.productKey,
      productName: q.productName,
      principal: q.principal,
      interest: q.interest,
      fee: q.fee,
      total: q.total,
      months: q.months,
      monthly: q.monthly,
      date: formatDate(today()),
      status: "submitted"
    };
    addNotification("Sample application submitted", "We received your sample application. Track it in plain language in My loans.");
    saveState();
    renderAll();
    announce("Sample application submitted.");
    go("tracking");
  });

  /* Support */
  $("#support-form").addEventListener("submit", function (e) {
    e.preventDefault();
    const msg = $("#support-message");
    if (msg.value.trim().length < 2) {
      $("#support-error").hidden = false;
      msg.setAttribute("aria-invalid", "true");
      msg.focus();
      return;
    }
    msg.setAttribute("aria-invalid", "false");
    $("#support-error").hidden = true;
    state.tickets.push({
      category: $("#support-category").value,
      message: msg.value.trim(),
      date: formatDate(today())
    });
    saveState();
    renderTickets();
    announce("Demo ticket submitted. Nothing was sent in this prototype.");
  });

  $("#reset-demo").addEventListener("click", function () {
    try { window.localStorage.removeItem(STORAGE_KEY); } catch (err) { /* ignore */ }
    window.location.reload();
  });
}

document.addEventListener("DOMContentLoaded", init);
