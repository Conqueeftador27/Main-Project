/* =========================================================================
   DemoStore — shared demo data service for the Philippine Lending
   Marketplace prototypes (mobile borrower app + admin portal).

   One persistent data source (localStorage) shared by both interfaces,
   with cross-tab synchronization (storage events + BroadcastChannel).

   SAMPLE DATA ONLY. No real accounts, no real money, no payment gateways.
   This is a frontend demo data service, not the production API.
   ========================================================================= */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.DemoStore = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var DATA_VERSION = 1;
  var STORAGE_KEY = "plm.demo.marketplace.v" + DATA_VERSION;
  var CHANNEL_NAME = "plm-demo-sync";
  var ADMIN_ACTOR = "Demo Admin";

  /* ------------------------------------------------------------------ */
  /* Small utilities                                                     */
  /* ------------------------------------------------------------------ */
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function round2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }
  function pad4(n) { return String(n).padStart(4, "0"); }
  function nowISO() { return new Date().toISOString(); }
  function addMonthsISO(iso, months) {
    var d = new Date(iso);
    d.setMonth(d.getMonth() + months);
    return d.toISOString();
  }
  function iso(dateStr) { return new Date(dateStr + "T09:00:00+08:00").toISOString(); }
  function fail(message) { var e = new Error(message); e.code = "VALIDATION"; throw e; }
  function requireText(v, label) {
    if (v === undefined || v === null || String(v).trim() === "") fail(label + " is required.");
    return String(v).trim();
  }
  function requireNumber(v, label) {
    var n = Number(v);
    if (!isFinite(n) || n <= 0) fail(label + " must be a positive number.");
    return n;
  }

  /* ------------------------------------------------------------------ */
  /* Money: flat interest + processing fee (SAMPLE terms only)           */
  /* ------------------------------------------------------------------ */
  function quote(principal, months, ratePct, feePct, kind) {
    principal = round2(requireNumber(principal, "Amount"));
    months = requireNumber(months, "Term");
    var requestedRate = ratePct, requestedFee = feePct, adjustments = [];
    if (kind === "cash" && principal <= 10000 && months <= 4) {
      // SAMPLE flat-interest preview: use the same monthly IRR of scheduled
      // payments that the API checks for covered small cash loans.
      function fits(rate, fee) {
        var payment = (principal + round2(principal * rate / 100 * months) + round2(principal * fee / 100)) / months;
        function pv(monthlyRate) {
          var sum = 0;
          for (var i = 1; i <= months; i++) sum += payment / Math.pow(1 + monthlyRate, i);
          return sum;
        }
        var lo = 0, hi = 1;
        for (var j = 0; j < 60; j++) {
          var mid = (lo + hi) / 2;
          if (pv(mid) > principal) lo = mid; else hi = mid;
        }
        return (lo + hi) / 2 * 100 <= 11.9999 &&
          round2(principal * rate / 100 * months) + round2(principal * fee / 100) <= principal;
      }
      ratePct = Math.min(ratePct, 6);
      if (!fits(ratePct, 0)) {
        var rateCents = Math.floor(ratePct * 100);
        while (rateCents > 0 && !fits(rateCents / 100, 0)) rateCents--;
        ratePct = rateCents / 100;
      }
      if (ratePct !== requestedRate) adjustments.push("Interest capped from " + requestedRate.toFixed(2) + "% to " + ratePct.toFixed(2) + "%/mo.");
      if (!fits(ratePct, feePct)) {
        var left = 0, right = Math.floor(feePct * 100);
        while (left < right) {
          var middle = Math.ceil((left + right) / 2);
          if (fits(ratePct, middle / 100)) left = middle; else right = middle - 1;
        }
        feePct = left / 100;
      }
      if (feePct !== requestedFee) adjustments.push("Fee capped from " + requestedFee.toFixed(2) + "% to " + feePct.toFixed(2) + "%.");
    }
    var interest = round2(principal * (ratePct / 100) * months);
    var fee = round2(principal * (feePct / 100));
    var total = round2(principal + interest + fee);
    var monthly = round2(total / months);
    return {
      principal: principal, months: months, ratePct: ratePct, feePct: feePct, adjustments: adjustments,
      interest: interest, fee: fee, total: total, monthly: monthly
    };
  }
  function buildSchedule(principal, months, ratePct, feePct, startISO, kind) {
    var q = quote(principal, months, ratePct, feePct, kind);
    var rows = [], allocated = 0;
    for (var i = 1; i <= months; i++) {
      var amount = i === months ? round2(q.total - allocated) : q.monthly;
      allocated = round2(allocated + amount);
      rows.push({
        n: i,
        dueDate: addMonthsISO(startISO, i),
        amount: amount,
        status: "upcoming",
        paidAt: null
      });
    }
    q.schedule = rows;
    return q;
  }
  function applyVerifiedPayments(app, transactions) {
    var verified = transactions
      .filter(function (t) { return t.applicationId === app.id && t.status === "verified"; })
      .sort(function (a, b) { return new Date(a.submittedAt) - new Date(b.submittedAt); });
    var available = 0;
    verified.forEach(function (t) { available = round2(available + t.amount); });
    (app.schedule || []).forEach(function (row) {
      if (available >= row.amount) {
        row.status = "paid";
        row.paidAt = row.dueDate;
        available = round2(available - row.amount);
      } else if (available > 0) {
        row.status = "partial";
        available = 0;
      } else {
        row.status = "upcoming";
      }
    });
    app.amountPaid = round2(verified.reduce(function (s, t) { return s + t.amount; }, 0));
    app.outstanding = round2(Math.max(0, app.totalPayable - app.amountPaid));
    return app;
  }
  function markOverdue(app) {
    var today = new Date();
    (app.schedule || []).forEach(function (row) {
      if ((row.status === "upcoming" || row.status === "partial") && new Date(row.dueDate) < today) {
        row.status = "overdue";
      }
    });
    return app;
  }

  /* ------------------------------------------------------------------ */
  /* Seed data (SAMPLE)                                                   */
  /* ------------------------------------------------------------------ */
  function buildSeed() {
    var createdAt = iso("2026-10-01");
    var borrowers = [
      {
        id: "BOR-0001", name: "Maria Dela Cruz", firstName: "Maria", lastName: "Dela Cruz",
        email: "maria@example.com", phone: "0917 555 0142", address: "Quezon City",
        employment: "Sales Associate", monthlyIncome: 28000,
        status: "active", kycStatus: "verified", otpVerified: true,
        registeredAt: iso("2026-11-02"), verifiedAt: iso("2026-11-03"), profileCompletedAt: iso("2026-11-03")
      },
      {
        id: "BOR-0002", name: "Juan Dela Cruz", firstName: "Juan", lastName: "Dela Cruz",
        email: "juan@example.com", phone: "0918 555 0123", address: "Makati City",
        employment: "Driver", monthlyIncome: 24000,
        status: "active", kycStatus: "verified", otpVerified: true,
        registeredAt: iso("2026-11-10"), verifiedAt: iso("2026-11-10"), profileCompletedAt: iso("2026-11-11")
      },
      {
        id: "BOR-0003", name: "Maria Santos", firstName: "Maria", lastName: "Santos",
        email: "maria.santos@example.com", phone: "0919 555 0198", address: "Pasig City",
        employment: "Teacher", monthlyIncome: 32000,
        status: "active", kycStatus: "pending", otpVerified: true,
        registeredAt: iso("2026-11-18"), verifiedAt: iso("2026-11-18"), profileCompletedAt: iso("2026-11-18")
      },
      {
        id: "BOR-0004", name: "Pedro Reyes", firstName: "Pedro", lastName: "Reyes",
        email: "pedro@example.com", phone: "0920 555 0177", address: "Caloocan City",
        employment: "Market Vendor", monthlyIncome: 18000,
        status: "suspended", kycStatus: "verified", otpVerified: true,
        registeredAt: iso("2026-10-25"), verifiedAt: iso("2026-10-26"), profileCompletedAt: iso("2026-10-26")
      }
    ];

    var cashProducts = [
      {
        id: "CASH-0001", code: "SAMPLE CASH LOAN 001", name: "Salary Loan", icon: "wallet",
        description: "For regularly employed borrowers. Fixed monthly schedule.",
        minAmount: 5000, maxAmount: 50000, step: 1000, terms: [3, 6, 9, 12],
        interestRate: 2.0, processingFee: 1.0, active: true,
        createdAt: createdAt, updatedAt: createdAt
      },
      {
        id: "CASH-0002", code: "SAMPLE CASH LOAN 002", name: "Small Business Loan", icon: "cart",
        description: "For sari-sari stores, online sellers and micro-enterprises.",
        minAmount: 10000, maxAmount: 100000, step: 1000, terms: [3, 6, 12, 18, 24],
        interestRate: 2.5, processingFee: 1.0, active: true,
        createdAt: createdAt, updatedAt: createdAt
      },
      {
        id: "CASH-0003", code: "SAMPLE CASH LOAN 003", name: "Emergency Loan", icon: "clock",
        description: "Short-term cash for urgent household needs.",
        minAmount: 3000, maxAmount: 20000, step: 500, terms: [3, 6],
        interestRate: 3.0, processingFee: 1.5, active: true,
        createdAt: createdAt, updatedAt: createdAt
      }
    ];

    var itemProducts = [
      {
        id: "ITM-0001", code: "SAMPLE SMARTPHONE INSTALLMENT", name: "Smartphone (128 GB)",
        category: "Gadgets", art: "phone", description: "6.5-inch display · 128 GB · dual SIM",
        price: 20000, terms: [6, 12, 18, 24], interestRate: 2.5, processingFee: 1.0,
        stock: 14, active: true, createdAt: createdAt, updatedAt: createdAt
      },
      {
        id: "ITM-0002", code: "SAMPLE LAPTOP INSTALLMENT", name: "14-inch Laptop for work & school",
        category: "Gadgets", art: "laptop", description: "16 GB RAM · 512 GB storage · 1-year store warranty",
        price: 35000, terms: [6, 12, 18, 24], interestRate: 2.5, processingFee: 1.0,
        stock: 6, active: true, createdAt: createdAt, updatedAt: createdAt
      },
      {
        id: "ITM-0003", code: "SAMPLE REFRIGERATOR INSTALLMENT", name: "Two-door Refrigerator",
        category: "Appliances", art: "fridge", description: "9 cu ft · frost-free · inverter motor",
        price: 25000, terms: [6, 12, 18, 24], interestRate: 2.5, processingFee: 1.0,
        stock: 3, active: true, createdAt: createdAt, updatedAt: createdAt
      },
      {
        id: "ITM-0004", code: "SAMPLE TELEVISION INSTALLMENT", name: "43-inch Smart TV",
        category: "Appliances", art: "tv", description: "4K panel · built-in streaming apps",
        price: 18000, terms: [6, 12, 18, 24], interestRate: 2.5, processingFee: 1.0,
        stock: 9, active: true, createdAt: createdAt, updatedAt: createdAt
      },
      {
        id: "ITM-0005", code: "SAMPLE WASHER INSTALLMENT", name: "7 kg Washing Machine",
        category: "Appliances", art: "washer", description: "Top-load · 12 wash cycles",
        price: 28000, terms: [6, 12, 18, 24], interestRate: 2.5, processingFee: 1.0,
        stock: 0, active: true, createdAt: createdAt, updatedAt: createdAt
      },
      {
        id: "ITM-0006", code: "SAMPLE MICROWAVE INSTALLMENT", name: "Microwave Oven 20L",
        category: "Appliances", art: "microwave", description: "20 L · 700 W · 5 power levels with defrost",
        price: 6500, terms: [6, 12], interestRate: 2.5, processingFee: 1.0,
        stock: 7, active: true, createdAt: createdAt, updatedAt: createdAt
      }
    ];

    var applications = [];
    var appCounter = 0;

    function addApp(o) {
      appCounter += 1;
      var product = o.kind === "cash"
        ? cashProducts.filter(function (p) { return p.id === o.productId; })[0]
        : itemProducts.filter(function (p) { return p.id === o.productId; })[0];
      var amount = o.amount || product.price || product.minAmount;
      var startISO = o.createdAt;
      var q = buildSchedule(amount, o.termMonths, product.interestRate, product.processingFee, startISO, "cash");
      var app = {
        id: "APP-" + pad4(appCounter),
        borrowerId: o.borrowerId,
        kind: o.kind,
        productId: product.id,
        productSnapshot: {
          id: product.id, code: product.code, name: product.name,
          interestRate: product.interestRate, processingFee: product.processingFee
        },
        amount: q.principal,
        termMonths: q.months,
        purpose: o.purpose || "",
        deliveryAddress: o.deliveryAddress || "",
        interest: q.interest,
        fee: q.fee,
        totalPayable: q.total,
        monthlyPayment: q.monthly,
        schedule: q.schedule,
        status: o.status,
        adminRemarks: o.adminRemarks || "",
        requiredDocuments: o.requiredDocuments || [],
        documents: o.documents || [
          { name: "Government ID", status: "submitted", submittedAt: startISO },
          { name: "Proof of income", status: "submitted", submittedAt: startISO }
        ],
        offerAccepted: !!o.offerAccepted,
        deliveryStatus: o.deliveryStatus || (o.kind === "item" ? "pending" : ""),
        createdAt: startISO,
        updatedAt: o.updatedAt || startISO,
        releasedAt: o.releasedAt || null,
        amountPaid: 0,
        outstanding: q.total,
        statusHistory: o.statusHistory || [{ status: o.status, at: startISO, actor: o.actor || "Demo Seed", note: o.note || "Seeded sample record." }]
      };
      applications.push(app);
      return app;
    }

    addApp({
      borrowerId: "BOR-0001", kind: "cash", productId: "CASH-0001", amount: 20000, termMonths: 6,
      purpose: "Emergency expenses", status: "submitted", createdAt: iso("2026-12-01"),
      documents: [
        { name: "Government ID", status: "submitted", submittedAt: iso("2026-12-01") },
        { name: "Proof of income", status: "submitted", submittedAt: iso("2026-12-01") }
      ]
    });
    addApp({
      borrowerId: "BOR-0002", kind: "cash", productId: "CASH-0002", amount: 50000, termMonths: 12,
      purpose: "Store inventory", status: "under_review", createdAt: iso("2026-11-28"),
      note: "Documents received; credit review started."
    });
    addApp({
      borrowerId: "BOR-0001", kind: "item", productId: "ITM-0002", amount: 35000, termMonths: 12,
      deliveryAddress: "123 Sampaloc St, Quezon City", status: "approved", createdAt: iso("2026-11-20"),
      updatedAt: iso("2026-12-02"), offerAccepted: true, deliveryStatus: "pending",
      note: "Approved on SAMPLE terms. Waiting for release."
    });
    addApp({
      borrowerId: "BOR-0003", kind: "cash", productId: "CASH-0003", amount: 15000, termMonths: 6,
      purpose: "Medical bills", status: "rejected", createdAt: iso("2026-11-15"),
      adminRemarks: "Income documents could not be verified. Please re-apply with a clearer proof of income.",
      note: "Rejected: unverifiable income documents."
    });
    addApp({
      borrowerId: "BOR-0001", kind: "cash", productId: "CASH-0001", amount: 30000, termMonths: 12,
      purpose: "Home repair", status: "released", createdAt: iso("2026-10-06"),
      updatedAt: iso("2026-10-08"), releasedAt: iso("2026-10-08"), offerAccepted: true,
      note: "Released to GCash (simulated)."
    });
    addApp({
      borrowerId: "BOR-0002", kind: "item", productId: "ITM-0004", amount: 18000, termMonths: 6,
      deliveryAddress: "45 Kalayaan Ave, Makati City", status: "released", createdAt: iso("2026-09-15"),
      updatedAt: iso("2026-09-20"), releasedAt: iso("2026-09-20"), offerAccepted: true,
      deliveryStatus: "delivered", note: "Delivered (simulated)."
    });

    var transactions = [
      {
        id: "TXN-0001", borrowerId: "BOR-0001", applicationId: "APP-0005", amount: 2785,
        channel: "GCash", reference: "SAMPLE-PAY-1001", status: "pending",
        submittedAt: iso("2026-12-05"), verifiedAt: null, note: "Awaiting verification (SAMPLE)."
      },
      {
        id: "TXN-0002", borrowerId: "BOR-0001", applicationId: "APP-0005", amount: 2785,
        channel: "GCash", reference: "SAMPLE-PAY-1000", status: "verified",
        submittedAt: iso("2026-11-06"), verifiedAt: iso("2026-11-06"), note: "Verified against provider result (SAMPLE)."
      },
      {
        id: "TXN-0003", borrowerId: "BOR-0002", applicationId: "APP-0006", amount: 3510,
        channel: "Maya", reference: "SAMPLE-PAY-0998", status: "rejected",
        submittedAt: iso("2026-11-20"), verifiedAt: iso("2026-11-21"), note: "Reference not found with provider (SAMPLE)."
      }
    ];

    // Recalculate seeded schedules/balances from verified transactions.
    applications.forEach(function (app) {
      applyVerifiedPayments(app, transactions);
      markOverdue(app);
    });

    var notifications = [
      {
        id: "NTF-0001", audience: "borrower", borrowerId: "BOR-0001", applicationId: "APP-0001",
        title: "Application submitted", body: "Your Salary Loan application APP-0001 was received. We will review it shortly.",
        kind: "info", read: false, createdAt: iso("2026-12-01")
      },
      {
        id: "NTF-0002", audience: "borrower", borrowerId: "BOR-0001", applicationId: "APP-0003",
        title: "Application approved", body: "Your laptop installment application APP-0003 was approved on SAMPLE terms.",
        kind: "good", read: false, createdAt: iso("2026-12-02")
      },
      {
        id: "NTF-0003", audience: "borrower", borrowerId: "BOR-0001", applicationId: "APP-0005",
        title: "Upcoming repayment", body: "Your next Salary Loan installment is due on 06 Jan 2027 (SAMPLE).",
        kind: "warn", read: false, createdAt: iso("2026-12-05")
      },
      {
        id: "NTF-0004", audience: "admin", borrowerId: "BOR-0001", applicationId: "APP-0001",
        title: "New cash loan application", body: "Maria Dela Cruz submitted APP-0001 for a Salary Loan.",
        kind: "info", read: false, createdAt: iso("2026-12-01")
      },
      {
        id: "NTF-0005", audience: "admin", borrowerId: "BOR-0001", applicationId: "APP-0005",
        title: "New payment submission", body: "TXN-0001 is pending verification for APP-0005.",
        kind: "warn", read: false, createdAt: iso("2026-12-05")
      }
    ];

    var auditLog = [
      {
        id: "AUD-0001", at: iso("2026-10-08"), actor: "Demo Admin", action: "application.released",
        entityType: "application", entityId: "APP-0005", details: "Released ₱30,000 to GCash (simulated)."
      },
      {
        id: "AUD-0002", at: iso("2026-12-02"), actor: "Demo Admin", action: "application.approved",
        entityType: "application", entityId: "APP-0003", details: "Approved laptop installment on SAMPLE terms."
      }
    ];

    return {
      version: DATA_VERSION,
      meta: { createdAt: createdAt, updatedAt: createdAt, revision: 1 },
      borrowers: borrowers,
      cashProducts: cashProducts,
      itemProducts: itemProducts,
      applications: applications,
      transactions: transactions,
      notifications: notifications,
      auditLog: auditLog,
      counters: {
        borrower: borrowers.length,
        application: applications.length,
        transaction: transactions.length,
        notification: notifications.length,
        audit: auditLog.length,
        cashProduct: cashProducts.length,
        itemProduct: itemProducts.length
      }
    };
  }

  /* ------------------------------------------------------------------ */
  /* Persistence + cross-tab synchronization                              */
  /* ------------------------------------------------------------------ */
  var memoryStorage = (function () {
    var map = {};
    return {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(map, k) ? map[k] : null; },
      setItem: function (k, v) { map[k] = String(v); },
      removeItem: function (k) { delete map[k]; }
    };
  })();

  function storage() {
    try {
      if (typeof localStorage !== "undefined" && localStorage) {
        localStorage.getItem(STORAGE_KEY);
        return localStorage;
      }
    } catch (e) { /* file:// or privacy mode can block storage */ }
    return memoryStorage;
  }

  var listeners = [];
  var channel = null;
  try {
    if (typeof window !== "undefined" && typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(CHANNEL_NAME);
    }
  } catch (e) { channel = null; }

  function emit() {
    var snapshot = getState();
    listeners.slice().forEach(function (fn) {
      try { fn(snapshot); } catch (e) { /* a broken listener must not break the store */ }
    });
  }

  function read() {
    var raw = storage().getItem(STORAGE_KEY);
    if (!raw) return null;
    try {
      var parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== DATA_VERSION) return null;
      return parsed;
    } catch (e) { return null; }
  }

  function write(state) {
    state.meta = state.meta || {};
    state.meta.updatedAt = nowISO();
    state.meta.revision = (state.meta.revision || 0) + 1;
    storage().setItem(STORAGE_KEY, JSON.stringify(state));
    if (channel) {
      try { channel.postMessage({ type: "update", revision: state.meta.revision }); } catch (e) { /* ignore */ }
    }
    emit();
    return state;
  }

  function ensure() {
    var state = read();
    if (!state) {
      state = buildSeed();
      write(state);
    }
    return state;
  }

  // Cross-tab: storage event (other tabs) + BroadcastChannel (belt and braces).
  if (typeof window !== "undefined" && window.addEventListener) {
    window.addEventListener("storage", function (event) {
      if (event.key === STORAGE_KEY) emit();
    });
  }
  if (channel) {
    channel.onmessage = function () { emit(); };
  }

  function subscribe(fn) {
    if (typeof fn !== "function") return function () {};
    listeners.push(fn);
    return function () {
      var i = listeners.indexOf(fn);
      if (i >= 0) listeners.splice(i, 1);
    };
  }

  function getState() {
    var state = read();
    if (!state) state = ensure();
    // Decorate released/approved applications with live schedule status.
    state.applications.forEach(function (app) { markOverdue(app); });
    return state;
  }

  function mutate(fn) {
    var state = ensure();
    var result = fn(state);
    write(state);
    return result;
  }

  /* ------------------------------------------------------------------ */
  /* Lookup helpers                                                      */
  /* ------------------------------------------------------------------ */
  function findBorrower(state, id) {
    return state.borrowers.filter(function (b) { return b.id === id; })[0] || null;
  }
  function findApplication(state, id) {
    return state.applications.filter(function (a) { return a.id === id; })[0] || null;
  }
  function findCashProduct(state, id) {
    return state.cashProducts.filter(function (p) { return p.id === id; })[0] || null;
  }
  function findItemProduct(state, id) {
    return state.itemProducts.filter(function (p) { return p.id === id; })[0] || null;
  }
  function findTransaction(state, id) {
    return state.transactions.filter(function (t) { return t.id === id; })[0] || null;
  }
  function nextId(state, kind, prefix) {
    state.counters[kind] = (state.counters[kind] || 0) + 1;
    return prefix + "-" + pad4(state.counters[kind]);
  }

  /* ------------------------------------------------------------------ */
  /* Notifications + audit                                               */
  /* ------------------------------------------------------------------ */
  function notify(state, o) {
    state.notifications.unshift({
      id: nextId(state, "notification", "NTF"),
      audience: o.audience,
      borrowerId: o.borrowerId || null,
      applicationId: o.applicationId || null,
      title: o.title,
      body: o.body,
      kind: o.kind || "info",
      read: false,
      createdAt: nowISO()
    });
  }
  function audit(state, o) {
    state.auditLog.unshift({
      id: nextId(state, "audit", "AUD"),
      at: nowISO(),
      actor: o.actor,
      action: o.action,
      entityType: o.entityType,
      entityId: o.entityId,
      details: o.details || ""
    });
  }

  /* ------------------------------------------------------------------ */
  /* Borrowers                                                           */
  /* ------------------------------------------------------------------ */
  function listBorrowers() {
    return clone(getState().borrowers);
  }
  function getBorrower(id) {
    var b = findBorrower(getState(), id);
    return b ? clone(b) : null;
  }
  function findBorrowerByContact(email, phone) {
    var cleanPhone = String(phone || "").replace(/\s+/g, "");
    var found = getState().borrowers.filter(function (b) {
      return (email && b.email.toLowerCase() === String(email).toLowerCase()) ||
        (cleanPhone && String(b.phone).replace(/\s+/g, "") === cleanPhone);
    })[0];
    return found ? clone(found) : null;
  }
  function registerBorrower(input) {
    return mutate(function (state) {
      var name = requireText(input.name, "Full name");
      var email = requireText(input.email, "Email").toLowerCase();
      var phone = requireText(input.phone, "Mobile number");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail("Enter a valid email address.");
      var cleanPhone = phone.replace(/\s+/g, "");
      var duplicate = state.borrowers.filter(function (b) {
        return b.email.toLowerCase() === email || String(b.phone).replace(/\s+/g, "") === cleanPhone;
      })[0];
      if (duplicate) fail("An account with that email or mobile number already exists. Sign in instead.");
      var parts = name.split(/\s+/);
      var borrower = {
        id: nextId(state, "borrower", "BOR"),
        name: name,
        firstName: parts[0] || name,
        lastName: parts.length > 1 ? parts[parts.length - 1] : "",
        email: email,
        phone: phone,
        address: "",
        employment: "",
        monthlyIncome: 0,
        status: "active",
        kycStatus: "pending",
        otpVerified: false,
        registeredAt: nowISO(),
        verifiedAt: null,
        profileCompletedAt: null
      };
      state.borrowers.push(borrower);
      notify(state, {
        audience: "admin", borrowerId: borrower.id,
        title: "New borrower registration",
        body: borrower.name + " (" + borrower.id + ") registered in the mobile app.",
        kind: "good"
      });
      audit(state, {
        actor: "Borrower " + borrower.id, action: "borrower.registered",
        entityType: "borrower", entityId: borrower.id, details: "Registered from the mobile borrower app."
      });
      return clone(borrower);
    });
  }
  function verifyOtp(borrowerId) {
    return mutate(function (state) {
      var b = findBorrower(state, borrowerId);
      if (!b) fail("Borrower not found.");
      b.otpVerified = true;
      b.verifiedAt = nowISO();
      notify(state, {
        audience: "borrower", borrowerId: b.id,
        title: "Registration verified", body: "Your one-time code was verified (demo OTP). Complete your profile to continue.",
        kind: "good"
      });
      return clone(b);
    });
  }
  function updateBorrowerProfile(borrowerId, patch) {
    return mutate(function (state) {
      var b = findBorrower(state, borrowerId);
      if (!b) fail("Borrower not found.");
      if (patch.name) {
        b.name = requireText(patch.name, "Full name");
        var parts = b.name.split(/\s+/);
        b.firstName = parts[0];
        b.lastName = parts.length > 1 ? parts[parts.length - 1] : "";
      }
      if (patch.address !== undefined) b.address = String(patch.address).trim();
      if (patch.employment !== undefined) b.employment = String(patch.employment).trim();
      if (patch.monthlyIncome !== undefined) b.monthlyIncome = Number(patch.monthlyIncome) || 0;
      b.profileCompletedAt = nowISO();
      return clone(b);
    });
  }
  function setBorrowerStatus(borrowerId, status, note) {
    var allowed = ["active", "suspended", "flagged"];
    if (allowed.indexOf(status) < 0) fail("Unknown borrower status.");
    return mutate(function (state) {
      var b = findBorrower(state, borrowerId);
      if (!b) fail("Borrower not found.");
      var before = b.status;
      b.status = status;
      notify(state, {
        audience: "borrower", borrowerId: b.id,
        title: "Account status updated",
        body: status === "suspended"
          ? "Your account has been suspended by an administrator. You cannot submit new applications while suspended."
          : status === "flagged"
            ? "Your account has been flagged for review. Some actions may be limited."
            : "Your account is active again. You can submit applications and payments.",
        kind: status === "active" ? "good" : "warn"
      });
      audit(state, {
        actor: ADMIN_ACTOR, action: "borrower.status_changed",
        entityType: "borrower", entityId: b.id,
        details: before + " → " + status + (note ? " · " + note : "")
      });
      return clone(b);
    });
  }
  function setBorrowerKyc(borrowerId, kycStatus) {
    if (["pending", "verified", "rejected"].indexOf(kycStatus) < 0) fail("Unknown KYC status.");
    return mutate(function (state) {
      var b = findBorrower(state, borrowerId);
      if (!b) fail("Borrower not found.");
      b.kycStatus = kycStatus;
      notify(state, {
        audience: "borrower", borrowerId: b.id,
        title: "Identity verification updated",
        body: "Your KYC documents are now marked " + kycStatus + " (SAMPLE).",
        kind: kycStatus === "verified" ? "good" : kycStatus === "rejected" ? "bad" : "info"
      });
      audit(state, {
        actor: ADMIN_ACTOR, action: "borrower.kyc_" + kycStatus,
        entityType: "borrower", entityId: b.id, details: "KYC status set to " + kycStatus + "."
      });
      return clone(b);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Products                                                            */
  /* ------------------------------------------------------------------ */
  function listCashProducts(opts) {
    var list = getState().cashProducts;
    if (opts && opts.activeOnly) list = list.filter(function (p) { return p.active; });
    return clone(list);
  }
  function listItemProducts(opts) {
    var list = getState().itemProducts;
    if (opts && opts.activeOnly) list = list.filter(function (p) { return p.active; });
    return clone(list);
  }
  function saveCashProduct(input) {
    return mutate(function (state) {
      var name = requireText(input.name, "Product name");
      var min = requireNumber(input.minAmount, "Minimum amount");
      var max = requireNumber(input.maxAmount, "Maximum amount");
      if (min > max) fail("Minimum amount cannot be greater than the maximum.");
      var terms = (input.terms || []).map(Number).filter(function (t) { return t > 0; });
      if (!terms.length) fail("Add at least one repayment term.");
      var p = input.id ? findCashProduct(state, input.id) : null;
      var isNew = !p;
      if (!p) {
        p = {
          id: nextId(state, "cashProduct", "CASH"), code: input.code || "",
          createdAt: nowISO(), active: true
        };
        state.cashProducts.push(p);
      }
      p.name = name;
      p.code = input.code || p.code || "SAMPLE CASH LOAN";
      p.icon = input.icon || p.icon || "wallet";
      p.description = String(input.description || "").trim();
      p.minAmount = min; p.maxAmount = max;
      p.step = Number(input.step) > 0 ? Number(input.step) : 1000;
      p.terms = terms;
      p.interestRate = Number(input.interestRate) || 0;
      p.processingFee = Number(input.processingFee) || 0;
      if (input.active !== undefined) p.active = !!input.active;
      p.updatedAt = nowISO();
      audit(state, {
        actor: ADMIN_ACTOR, action: isNew ? "cash_product.created" : "cash_product.updated",
        entityType: "cashProduct", entityId: p.id, details: p.name + " · SAMPLE terms."
      });
      return clone(p);
    });
  }
  function setCashProductActive(id, active) {
    return mutate(function (state) {
      var p = findCashProduct(state, id);
      if (!p) fail("Cash loan product not found.");
      p.active = !!active;
      p.updatedAt = nowISO();
      audit(state, {
        actor: ADMIN_ACTOR, action: active ? "cash_product.activated" : "cash_product.deactivated",
        entityType: "cashProduct", entityId: p.id, details: p.name
      });
      return clone(p);
    });
  }
  function saveItemProduct(input) {
    return mutate(function (state) {
      var name = requireText(input.name, "Product name");
      var price = requireNumber(input.price, "Price");
      var terms = (input.terms || []).map(Number).filter(function (t) { return t > 0; });
      if (!terms.length) fail("Add at least one installment term.");
      var p = input.id ? findItemProduct(state, input.id) : null;
      var isNew = !p;
      if (!p) {
        p = {
          id: nextId(state, "itemProduct", "ITM"), code: input.code || "SAMPLE ITEM INSTALLMENT",
          createdAt: nowISO(), active: true, stock: 0
        };
        state.itemProducts.push(p);
      }
      p.name = name;
      p.category = input.category || p.category || "Gadgets";
      p.art = input.art || p.art || "phone";
      p.description = String(input.description || "").trim();
      p.price = price;
      p.terms = terms;
      p.interestRate = Number(input.interestRate) || 0;
      p.processingFee = Number(input.processingFee) || 0;
      var stock = Number(input.stock);
      p.stock = isFinite(stock) && stock >= 0 ? Math.floor(stock) : (p.stock || 0);
      if (input.imageData !== undefined) p.imageData = input.imageData || null;
      if (input.active !== undefined) p.active = !!input.active;
      p.updatedAt = nowISO();
      audit(state, {
        actor: ADMIN_ACTOR, action: isNew ? "item_product.created" : "item_product.updated",
        entityType: "itemProduct", entityId: p.id, details: p.name + " · SAMPLE terms."
      });
      return clone(p);
    });
  }
  function setItemProductActive(id, active) {
    return mutate(function (state) {
      var p = findItemProduct(state, id);
      if (!p) fail("Item product not found.");
      p.active = !!active;
      p.updatedAt = nowISO();
      audit(state, {
        actor: ADMIN_ACTOR, action: active ? "item_product.activated" : "item_product.deactivated",
        entityType: "itemProduct", entityId: p.id, details: p.name
      });
      return clone(p);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Applications                                                        */
  /* ------------------------------------------------------------------ */
  var APPLICATION_TRANSITIONS = {
    draft: ["submitted", "cancelled"],
    submitted: ["under_review", "additional_documents", "approved", "rejected", "cancelled"],
    under_review: ["additional_documents", "approved", "rejected", "cancelled"],
    additional_documents: ["under_review", "approved", "rejected", "cancelled"],
    approved: ["released", "cancelled"],
    rejected: [],
    cancelled: [],
    released: []
  };
  var ACTIVE_APPLICATION_STATUSES = ["submitted", "under_review", "additional_documents", "approved"];

  function listApplications(filter) {
    filter = filter || {};
    var list = getState().applications;
    if (filter.borrowerId) list = list.filter(function (a) { return a.borrowerId === filter.borrowerId; });
    if (filter.kind) list = list.filter(function (a) { return a.kind === filter.kind; });
    if (filter.status) list = list.filter(function (a) { return a.status === filter.status; });
    if (filter.statuses) list = list.filter(function (a) { return filter.statuses.indexOf(a.status) >= 0; });
    return clone(list.sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); }));
  }
  function getApplication(id) {
    var a = findApplication(getState(), id);
    return a ? clone(a) : null;
  }
  function assertCanApply(state, borrower, product, kind, productId) {
    if (!borrower) fail("Sign in first.");
    if (borrower.status === "suspended") fail("Your account is suspended. You cannot submit new applications.");
    if (!product) fail("Product not found.");
    if (!product.active) fail("This product is no longer available.");
    if (kind === "item" && product.stock <= 0) fail("This item is out of stock.");
    var duplicate = state.applications.filter(function (a) {
      return a.borrowerId === borrower.id && a.productId === productId &&
        ACTIVE_APPLICATION_STATUSES.indexOf(a.status) >= 0;
    })[0];
    if (duplicate) fail("You already have an active application (" + duplicate.id + ") for this product.");
  }
  function createCashApplication(input) {
    return mutate(function (state) {
      var borrower = findBorrower(state, input.borrowerId);
      var product = findCashProduct(state, input.productId);
      assertCanApply(state, borrower, product, "cash", input.productId);
      var amount = requireNumber(input.amount, "Loan amount");
      if (amount < product.minAmount || amount > product.maxAmount) {
        fail("Amount must be between " + product.minAmount + " and " + product.maxAmount + ".");
      }
      var months = Number(input.termMonths);
      if (product.terms.indexOf(months) < 0) fail("Choose one of the offered repayment terms.");
      var q = buildSchedule(amount, months, product.interestRate, product.processingFee, nowISO(), "cash");
      var app = {
        id: nextId(state, "application", "APP"),
        borrowerId: borrower.id, kind: "cash", productId: product.id,
        productSnapshot: {
          id: product.id, code: product.code, name: product.name,
          interestRate: q.ratePct, processingFee: q.feePct
        },
        amount: q.principal, termMonths: months,
        purpose: String(input.purpose || "").trim(),
        deliveryAddress: "",
        interest: q.interest, fee: q.fee, totalPayable: q.total, monthlyPayment: q.monthly,
        schedule: q.schedule,
        status: "submitted",
        adminRemarks: "", requiredDocuments: [],
        documents: input.documents || [
          { name: "Government ID", status: "submitted", submittedAt: nowISO() },
          { name: "Proof of income", status: "submitted", submittedAt: nowISO() }
        ],
        offerAccepted: false, deliveryStatus: "",
        createdAt: nowISO(), updatedAt: nowISO(), releasedAt: null,
        amountPaid: 0, outstanding: q.total,
        statusHistory: [{ status: "submitted", at: nowISO(), actor: "Borrower " + borrower.id, note: "Application submitted from the mobile app." }]
      };
      state.applications.unshift(app);
      notify(state, {
        audience: "admin", borrowerId: borrower.id, applicationId: app.id,
        title: "New cash loan application",
        body: borrower.name + " submitted " + app.id + " for " + product.name + ".",
        kind: "info"
      });
      notify(state, {
        audience: "borrower", borrowerId: borrower.id, applicationId: app.id,
        title: "Application submitted",
        body: "Your " + product.name + " application " + app.id + " was received.",
        kind: "info"
      });
      audit(state, {
        actor: "Borrower " + borrower.id, action: "application.submitted",
        entityType: "application", entityId: app.id,
        details: "Cash loan · " + product.name + " · SAMPLE ₱" + app.amount
      });
      return clone(app);
    });
  }
  function createItemApplication(input) {
    return mutate(function (state) {
      var borrower = findBorrower(state, input.borrowerId);
      var product = findItemProduct(state, input.productId);
      assertCanApply(state, borrower, product, "item", input.productId);
      var months = Number(input.termMonths);
      if (product.terms.indexOf(months) < 0) fail("Choose one of the offered installment terms.");
      var q = buildSchedule(product.price, months, product.interestRate, product.processingFee, nowISO());
      var app = {
        id: nextId(state, "application", "APP"),
        borrowerId: borrower.id, kind: "item", productId: product.id,
        productSnapshot: {
          id: product.id, code: product.code, name: product.name,
          interestRate: product.interestRate, processingFee: product.processingFee
        },
        amount: q.principal, termMonths: months, purpose: "",
        deliveryAddress: String(input.deliveryAddress || "").trim(),
        interest: q.interest, fee: q.fee, totalPayable: q.total, monthlyPayment: q.monthly,
        schedule: q.schedule,
        status: "submitted",
        adminRemarks: "", requiredDocuments: [],
        documents: input.documents || [
          { name: "Government ID", status: "submitted", submittedAt: nowISO() },
          { name: "Proof of address", status: "submitted", submittedAt: nowISO() }
        ],
        offerAccepted: false, deliveryStatus: "pending",
        createdAt: nowISO(), updatedAt: nowISO(), releasedAt: null,
        amountPaid: 0, outstanding: q.total,
        statusHistory: [{ status: "submitted", at: nowISO(), actor: "Borrower " + borrower.id, note: "Item installment application submitted from the mobile app." }]
      };
      state.applications.unshift(app);
      notify(state, {
        audience: "admin", borrowerId: borrower.id, applicationId: app.id,
        title: "New installment application",
        body: borrower.name + " applied for " + product.name + " (" + app.id + ").",
        kind: "info"
      });
      notify(state, {
        audience: "borrower", borrowerId: borrower.id, applicationId: app.id,
        title: "Installment application submitted",
        body: "Your application " + app.id + " for " + product.name + " was received.",
        kind: "info"
      });
      audit(state, {
        actor: "Borrower " + borrower.id, action: "application.submitted",
        entityType: "application", entityId: app.id,
        details: "Item installment · " + product.name + " · SAMPLE ₱" + app.amount
      });
      return clone(app);
    });
  }
  function setApplicationStatus(id, status, opts) {
    opts = opts || {};
    return mutate(function (state) {
      var app = findApplication(state, id);
      if (!app) fail("Application not found.");
      var allowed = APPLICATION_TRANSITIONS[app.status] || [];
      if (allowed.indexOf(status) < 0) fail("Cannot change " + app.id + " from " + app.status + " to " + status + ".");
      if (status === "rejected" && !String(opts.note || "").trim() && !String(opts.remarks || "").trim()) {
        fail("A rejection reason is required.");
      }
      if (status === "additional_documents" && !(opts.requiredDocuments && opts.requiredDocuments.length)) {
        fail("List at least one required document.");
      }
      var borrower = findBorrower(state, app.borrowerId);
      var before = app.status;
      app.status = status;
      app.updatedAt = nowISO();
      if (opts.remarks !== undefined) app.adminRemarks = String(opts.remarks).trim();
      if (status === "additional_documents") {
        app.requiredDocuments = opts.requiredDocuments.slice();
        app.documents.forEach(function (d) {
          if (app.requiredDocuments.indexOf(d.name) >= 0) d.status = "resubmit";
        });
      }
      if (status === "approved") {
        app.requiredDocuments = [];
      }
      if (status === "released") {
        app.releasedAt = nowISO();
        if (app.kind === "item") {
          var item = findItemProduct(state, app.productId);
          if (item && item.stock > 0) item.stock -= 1;
          app.deliveryStatus = "preparing";
        }
      }
      app.statusHistory.push({
        status: status,
        at: nowISO(),
        actor: opts.actor || ADMIN_ACTOR,
        note: opts.note || ""
      });
      var labels = {
        under_review: "under review", additional_documents: "needs more documents",
        approved: "approved", rejected: "rejected", released: "released", cancelled: "cancelled"
      };
      if (borrower) {
        notify(state, {
          audience: "borrower", borrowerId: borrower.id, applicationId: app.id,
          title: "Application " + (labels[status] || status),
          body: "Your application " + app.id + " is now " + (labels[status] || status) + "." +
            (app.adminRemarks ? " Admin note: " + app.adminRemarks : "") +
            (status === "additional_documents" ? " Please submit: " + app.requiredDocuments.join(", ") + "." : ""),
          kind: status === "approved" || status === "released" ? "good" : status === "rejected" ? "bad" : "warn"
        });
      }
      audit(state, {
        actor: opts.actor || ADMIN_ACTOR, action: "application." + status,
        entityType: "application", entityId: app.id,
        details: before + " → " + status + (opts.note ? " · " + opts.note : "")
      });
      return clone(app);
    });
  }
  function acceptOffer(id) {
    return mutate(function (state) {
      var app = findApplication(state, id);
      if (!app) fail("Application not found.");
      if (app.status !== "approved") fail("Only an approved application has an offer to accept.");
      app.offerAccepted = true;
      app.updatedAt = nowISO();
      app.statusHistory.push({ status: "approved", at: nowISO(), actor: "Borrower " + app.borrowerId, note: "Offer accepted by borrower." });
      notify(state, {
        audience: "admin", borrowerId: app.borrowerId, applicationId: app.id,
        title: "Offer accepted",
        body: "Borrower accepted the offer for " + app.id + ". Ready for release.",
        kind: "good"
      });
      audit(state, {
        actor: "Borrower " + app.borrowerId, action: "application.offer_accepted",
        entityType: "application", entityId: app.id, details: "Borrower accepted the SAMPLE offer."
      });
      return clone(app);
    });
  }
  function cancelApplication(id, note) {
    return mutate(function (state) {
      var app = findApplication(state, id);
      if (!app) fail("Application not found.");
      var allowed = APPLICATION_TRANSITIONS[app.status] || [];
      if (allowed.indexOf("cancelled") < 0) fail("This application can no longer be cancelled.");
      var before = app.status;
      app.status = "cancelled";
      app.updatedAt = nowISO();
      app.statusHistory.push({ status: "cancelled", at: nowISO(), actor: "Borrower " + app.borrowerId, note: note || "Cancelled by borrower." });
      notify(state, {
        audience: "admin", borrowerId: app.borrowerId, applicationId: app.id,
        title: "Application cancelled", body: "Borrower cancelled " + app.id + ".",
        kind: "warn"
      });
      audit(state, {
        actor: "Borrower " + app.borrowerId, action: "application.cancelled",
        entityType: "application", entityId: app.id, details: before + " → cancelled"
      });
      return clone(app);
    });
  }
  function submitAdditionalDocuments(id, names) {
    return mutate(function (state) {
      var app = findApplication(state, id);
      if (!app) fail("Application not found.");
      if (app.status !== "additional_documents") fail("No additional documents were requested.");
      var wanted = app.requiredDocuments.slice();
      var submitted = (names && names.length ? names : wanted).filter(function (n) { return wanted.indexOf(n) >= 0; });
      if (!submitted.length) fail("Nothing to submit.");
      app.documents.forEach(function (d) {
        if (submitted.indexOf(d.name) >= 0) { d.status = "submitted"; d.submittedAt = nowISO(); }
      });
      app.status = "under_review";
      app.updatedAt = nowISO();
      app.statusHistory.push({ status: "under_review", at: nowISO(), actor: "Borrower " + app.borrowerId, note: "Additional documents submitted: " + submitted.join(", ") });
      notify(state, {
        audience: "admin", borrowerId: app.borrowerId, applicationId: app.id,
        title: "New document submission", body: app.borrowerId + " submitted documents for " + app.id + ": " + submitted.join(", ") + ".",
        kind: "info"
      });
      audit(state, {
        actor: "Borrower " + app.borrowerId, action: "application.documents_submitted",
        entityType: "application", entityId: app.id, details: submitted.join(", ")
      });
      return clone(app);
    });
  }
  function setDeliveryStatus(id, deliveryStatus) {
    var allowed = ["pending", "preparing", "out_for_delivery", "delivered"];
    if (allowed.indexOf(deliveryStatus) < 0) fail("Unknown delivery status.");
    return mutate(function (state) {
      var app = findApplication(state, id);
      if (!app) fail("Application not found.");
      if (app.kind !== "item") fail("Delivery applies to item applications only.");
      app.deliveryStatus = deliveryStatus;
      app.updatedAt = nowISO();
      notify(state, {
        audience: "borrower", borrowerId: app.borrowerId, applicationId: app.id,
        title: "Delivery update",
        body: "Your item order for " + app.id + " is now: " + deliveryStatus.replace(/_/g, " ") + ".",
        kind: deliveryStatus === "delivered" ? "good" : "info"
      });
      audit(state, {
        actor: ADMIN_ACTOR, action: "application.delivery_" + deliveryStatus,
        entityType: "application", entityId: app.id, details: "Fulfillment status set to " + deliveryStatus + "."
      });
      return clone(app);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Payments                                                            */
  /* ------------------------------------------------------------------ */
  function listTransactions(filter) {
    filter = filter || {};
    var list = getState().transactions;
    if (filter.borrowerId) list = list.filter(function (t) { return t.borrowerId === filter.borrowerId; });
    if (filter.applicationId) list = list.filter(function (t) { return t.applicationId === filter.applicationId; });
    if (filter.status) list = list.filter(function (t) { return t.status === filter.status; });
    return clone(list.sort(function (a, b) { return new Date(b.submittedAt) - new Date(a.submittedAt); }));
  }
  function submitPayment(input) {
    return mutate(function (state) {
      var borrower = findBorrower(state, input.borrowerId);
      if (!borrower) fail("Sign in first.");
      if (borrower.status === "suspended") fail("Your account is suspended. You cannot submit payments.");
      var app = findApplication(state, input.applicationId);
      if (!app || app.borrowerId !== borrower.id) fail("Loan not found.");
      if (app.status !== "released") fail("Payments are available only for released loans.");
      var amount = round2(requireNumber(input.amount, "Payment amount"));
      if (amount > app.outstanding) fail("Payment is more than the outstanding balance (₱" + app.outstanding.toFixed(2) + ").");
      var pending = state.transactions.filter(function (t) {
        return t.applicationId === app.id && t.status === "pending";
      })[0];
      if (pending) fail("You already have a pending payment (" + pending.id + ") awaiting verification.");
      var tx = {
        id: nextId(state, "transaction", "TXN"),
        borrowerId: borrower.id,
        applicationId: app.id,
        amount: amount,
        channel: String(input.channel || "GCash"),
        reference: input.reference || ("SAMPLE-PAY-" + Math.floor(1000 + Math.random() * 9000)),
        status: "pending",
        submittedAt: nowISO(),
        verifiedAt: null,
        note: "Awaiting admin verification (SAMPLE)."
      };
      state.transactions.unshift(tx);
      notify(state, {
        audience: "admin", borrowerId: borrower.id, applicationId: app.id,
        title: "New payment submission",
        body: borrower.name + " submitted " + tx.id + " (₱" + amount.toFixed(2) + ") for " + app.id + ".",
        kind: "warn"
      });
      notify(state, {
        audience: "borrower", borrowerId: borrower.id, applicationId: app.id,
        title: "Payment received (pending)",
        body: "We received your " + tx.id + " payment of ₱" + amount.toFixed(2) + ". It will show as verified after the admin checks the simulated provider result.",
        kind: "info"
      });
      audit(state, {
        actor: "Borrower " + borrower.id, action: "payment.submitted",
        entityType: "transaction", entityId: tx.id,
        details: app.id + " · ₱" + amount.toFixed(2) + " · " + tx.channel + " (simulated)"
      });
      return clone(tx);
    });
  }
  function verifyPayment(id, note) {
    return mutate(function (state) {
      var tx = findTransaction(state, id);
      if (!tx) fail("Payment not found.");
      if (tx.status !== "pending") fail("Only pending payments can be verified.");
      var app = findApplication(state, tx.applicationId);
      if (!app) fail("Linked loan not found.");
      tx.status = "verified";
      tx.verifiedAt = nowISO();
      tx.note = String(note || "Verified against the simulated provider result.");
      applyVerifiedPayments(app, state.transactions);
      markOverdue(app);
      notify(state, {
        audience: "borrower", borrowerId: tx.borrowerId, applicationId: app.id,
        title: "Payment verified",
        body: "Your payment " + tx.id + " of ₱" + tx.amount.toFixed(2) + " was verified. Outstanding balance: ₱" + app.outstanding.toFixed(2) + ".",
        kind: "good"
      });
      audit(state, {
        actor: ADMIN_ACTOR, action: "payment.verified",
        entityType: "transaction", entityId: tx.id,
        details: "₱" + tx.amount.toFixed(2) + " applied to " + app.id + " · balance ₱" + app.outstanding.toFixed(2)
      });
      return clone(tx);
    });
  }
  function rejectPayment(id, note) {
    return mutate(function (state) {
      var tx = findTransaction(state, id);
      if (!tx) fail("Payment not found.");
      if (tx.status !== "pending") fail("Only pending payments can be rejected.");
      tx.status = "rejected";
      tx.verifiedAt = nowISO();
      tx.note = String(note || "Rejected: the simulated provider result did not match.");
      notify(state, {
        audience: "borrower", borrowerId: tx.borrowerId, applicationId: tx.applicationId,
        title: "Payment could not be verified",
        body: "Your payment " + tx.id + " was rejected. " + tx.note,
        kind: "bad"
      });
      audit(state, {
        actor: ADMIN_ACTOR, action: "payment.rejected",
        entityType: "transaction", entityId: tx.id, details: tx.note
      });
      return clone(tx);
    });
  }
  function getLoanSummary(applicationId) {
    var state = getState();
    var app = findApplication(state, applicationId);
    if (!app) return null;
    var txs = state.transactions.filter(function (t) { return t.applicationId === app.id; });
    var verified = txs.filter(function (t) { return t.status === "verified"; });
    var pending = txs.filter(function (t) { return t.status === "pending"; });
    var paid = round2(verified.reduce(function (s, t) { return s + t.amount; }, 0));
    var nextDue = (app.schedule || []).filter(function (r) { return r.status !== "paid"; })[0] || null;
    return {
      applicationId: app.id,
      totalPayable: app.totalPayable,
      amountPaid: paid,
      outstanding: round2(Math.max(0, app.totalPayable - paid)),
      pendingAmount: round2(pending.reduce(function (s, t) { return s + t.amount; }, 0)),
      nextDue: nextDue ? clone(nextDue) : null,
      paymentsCount: verified.length,
      overdue: (app.schedule || []).some(function (r) { return r.status === "overdue"; })
    };
  }

  /* ------------------------------------------------------------------ */
  /* Notifications (read)                                                */
  /* ------------------------------------------------------------------ */
  function listNotifications(audience, borrowerId) {
    var list = getState().notifications.filter(function (n) {
      if (n.audience !== audience) return false;
      if (audience === "borrower" && borrowerId && n.borrowerId !== borrowerId) return false;
      return true;
    });
    return clone(list);
  }
  function unreadCount(audience, borrowerId) {
    return listNotifications(audience, borrowerId).filter(function (n) { return !n.read; }).length;
  }
  function markNotificationRead(id) {
    return mutate(function (state) {
      var n = state.notifications.filter(function (x) { return x.id === id; })[0];
      if (n) n.read = true;
      return n ? clone(n) : null;
    });
  }
  function markAllNotificationsRead(audience, borrowerId) {
    return mutate(function (state) {
      state.notifications.forEach(function (n) {
        if (n.audience !== audience) return;
        if (audience === "borrower" && borrowerId && n.borrowerId !== borrowerId) return;
        n.read = true;
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /* Dashboard statistics (computed from the shared records)             */
  /* ------------------------------------------------------------------ */
  function getAdminStats() {
    var state = getState();
    var apps = state.applications;
    var released = apps.filter(function (a) { return a.status === "released"; });
    return {
      totalRegisteredBorrowers: state.borrowers.length,
      activeBorrowers: state.borrowers.filter(function (b) { return b.status === "active"; }).length,
      pendingLoanApplications: apps.filter(function (a) { return ["submitted", "under_review", "additional_documents"].indexOf(a.status) >= 0; }).length,
      approvedLoanApplications: apps.filter(function (a) { return a.status === "approved"; }).length,
      rejectedLoanApplications: apps.filter(function (a) { return a.status === "rejected"; }).length,
      activeCashLoanProducts: state.cashProducts.filter(function (p) { return p.active; }).length,
      activeInstallmentProducts: state.itemProducts.filter(function (p) { return p.active; }).length,
      totalSimulatedLoanReleases: round2(released.reduce(function (s, a) { return s + a.amount; }, 0)),
      totalOutstandingLoanBalance: round2(released.reduce(function (s, a) { return s + a.outstanding; }, 0)),
      pendingPayments: state.transactions.filter(function (t) { return t.status === "pending"; }).length,
      verifiedPayments: state.transactions.filter(function (t) { return t.status === "verified"; }).length,
      rejectedPayments: state.transactions.filter(function (t) { return t.status === "rejected"; }).length,
      overdueAccounts: released.filter(function (a) {
        return (a.schedule || []).some(function (r) { return r.status === "overdue"; });
      }).length,
      unreadAdminNotifications: state.notifications.filter(function (n) { return n.audience === "admin" && !n.read; }).length
    };
  }

  /* ------------------------------------------------------------------ */
  /* Audit log + reset                                                   */
  /* ------------------------------------------------------------------ */
  function listAuditLog() {
    return clone(getState().auditLog);
  }
  function reset() {
    var fresh = buildSeed();
    storage().setItem(STORAGE_KEY, JSON.stringify(fresh));
    if (channel) {
      try { channel.postMessage({ type: "reset" }); } catch (e) { /* ignore */ }
    }
    emit();
    return clone(fresh);
  }

  /* ------------------------------------------------------------------ */
  /* Public API                                                          */
  /* ------------------------------------------------------------------ */
  return {
    STORAGE_KEY: STORAGE_KEY,
    DATA_VERSION: DATA_VERSION,
    // core
    getState: getState,
    subscribe: subscribe,
    reset: reset,
    // borrowers
    listBorrowers: listBorrowers,
    getBorrower: getBorrower,
    findBorrowerByContact: findBorrowerByContact,
    registerBorrower: registerBorrower,
    verifyOtp: verifyOtp,
    updateBorrowerProfile: updateBorrowerProfile,
    setBorrowerStatus: setBorrowerStatus,
    setBorrowerKyc: setBorrowerKyc,
    // products
    listCashProducts: listCashProducts,
    listItemProducts: listItemProducts,
    saveCashProduct: saveCashProduct,
    setCashProductActive: setCashProductActive,
    saveItemProduct: saveItemProduct,
    setItemProductActive: setItemProductActive,
    // applications
    listApplications: listApplications,
    getApplication: getApplication,
    createCashApplication: createCashApplication,
    createItemApplication: createItemApplication,
    setApplicationStatus: setApplicationStatus,
    acceptOffer: acceptOffer,
    cancelApplication: cancelApplication,
    submitAdditionalDocuments: submitAdditionalDocuments,
    setDeliveryStatus: setDeliveryStatus,
    APPLICATION_TRANSITIONS: APPLICATION_TRANSITIONS,
    // payments
    listTransactions: listTransactions,
    submitPayment: submitPayment,
    verifyPayment: verifyPayment,
    rejectPayment: rejectPayment,
    getLoanSummary: getLoanSummary,
    // notifications
    listNotifications: listNotifications,
    unreadCount: unreadCount,
    markNotificationRead: markNotificationRead,
    markAllNotificationsRead: markAllNotificationsRead,
    // admin
    getAdminStats: getAdminStats,
    listAuditLog: listAuditLog,
    // helpers shared by the two interfaces
    quote: quote
  };
});
