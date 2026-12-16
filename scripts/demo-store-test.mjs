/* Headless integration test for the shared DemoStore.
   Run: node scripts/demo-store-test.mjs
   Uses a fake localStorage, so no browser is needed. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Fake localStorage shared by both "tabs" of the same origin.
const memory = new Map();
globalThis.localStorage = {
  getItem: (k) => (memory.has(k) ? memory.get(k) : null),
  setItem: (k, v) => memory.set(k, String(v)),
  removeItem: (k) => memory.delete(k)
};

// The store lives inside index.html as <script id="demo-store">; load it from there.
const html = readFileSync(fileURLToPath(new URL("../index.html", import.meta.url)), "utf8");
const match = html.match(/<script id="demo-store">([\s\S]*?)<\/script>/);
if (!match) throw new Error('index.html has no <script id="demo-store"> block');
const module = { exports: {} };
new Function("module", match[1].replace(/<\\\/script/g, "</script"))(module);
const DemoStore = module.exports;
let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log("  ok  " + name);
  } catch (error) {
    console.error("FAIL  " + name);
    throw error;
  }
}
function fresh() {
  DemoStore.reset();
  return DemoStore.getState();
}

console.log("DemoStore integration tests");

test("seed data has consistent IDs across the shared records", () => {
  const s = fresh();
  assert.equal(s.borrowers.length, 48);
  assert.equal(s.borrowers[0].id, "BOR-0001");
  assert.equal(s.applications.some((a) => a.id === "APP-0001"), true);
  assert.equal(s.transactions.some((t) => t.id === "TXN-0001"), true);
  assert.equal(s.cashProducts.some((p) => p.id === "CASH-0001"), true);
  assert.equal(s.itemProducts.some((p) => p.id === "ITM-0001"), true);
  for (const app of s.applications) {
    assert.ok(s.borrowers.some((b) => b.id === app.borrowerId), "app borrower exists: " + app.id);
  }
});

test("registration creates one borrower record and prevents duplicates", () => {
  fresh();
  const before = DemoStore.listBorrowers().length;
  const b = DemoStore.registerBorrower({ name: "Ana Lim", email: "ana@example.com", phone: "0917 000 1111" });
  assert.equal(b.id, "BOR-0049");
  assert.equal(DemoStore.listBorrowers().length, before + 1);
  assert.throws(
    () => DemoStore.registerBorrower({ name: "Ana Again", email: "ana@example.com", phone: "0999 000 0000" }),
    /already exists/
  );
  assert.equal(DemoStore.listBorrowers().length, before + 1);
  DemoStore.verifyOtp(b.id);
  assert.equal(DemoStore.getBorrower(b.id).otpVerified, true);
  DemoStore.updateBorrowerProfile(b.id, { address: "Manila", employment: "Clerk", monthlyIncome: 25000 });
  assert.equal(DemoStore.getBorrower(b.id).address, "Manila");
});

test("cash application freezes product pricing and prevents duplicates", () => {
  fresh();
  const product = DemoStore.listCashProducts({ activeOnly: true })[0];
  const app = DemoStore.createCashApplication({
    borrowerId: "BOR-0003", productId: product.id, amount: 12000, termMonths: 6, purpose: "Test"
  });
  assert.equal(app.status, "submitted");
  assert.equal(app.productSnapshot.interestRate, product.interestRate);
  assert.equal(app.schedule.length, 6);
  assert.equal(app.totalPayable, Math.round((12000 + 12000 * 0.02 * 6 + 120) * 100) / 100);
  assert.throws(
    () => DemoStore.createCashApplication({ borrowerId: "BOR-0003", productId: product.id, amount: 10000, termMonths: 6 }),
    /already have an active application/
  );
  // Product pricing change must not alter the existing application.
  DemoStore.saveCashProduct({ ...product, id: product.id, interestRate: 5 });
  assert.equal(DemoStore.getApplication(app.id).productSnapshot.interestRate, product.interestRate);
  assert.equal(DemoStore.getApplication(app.id).totalPayable, app.totalPayable);
});

test("covered SAMPLE cash loans cap the quoted rate and fee and freeze adjusted terms", () => {
  fresh();
  const product = DemoStore.saveCashProduct({
    name: "Capped test", minAmount: 1000, maxAmount: 20000, terms: [4, 6],
    interestRate: 15, processingFee: 90, active: true
  });
  const q = DemoStore.quote(10000, 4, product.interestRate, product.processingFee, "cash");
  assert.ok(q.ratePct <= 6 && q.ratePct < product.interestRate);
  assert.ok(q.feePct < product.processingFee);
  assert.ok(q.interest + q.fee <= 10000);
  assert.equal(q.adjustments.length, 2);
  const app = DemoStore.createCashApplication({
    borrowerId: "BOR-0003", productId: product.id, amount: 10000, termMonths: 4, purpose: "Test"
  });
  assert.equal(app.productSnapshot.interestRate, q.ratePct);
  assert.equal(app.productSnapshot.processingFee, q.feePct);
  assert.equal(app.totalPayable, q.total);
  const outside = DemoStore.quote(10000, 6, product.interestRate, product.processingFee, "cash");
  assert.equal(outside.ratePct, 15);
  assert.equal(outside.feePct, 90);
});

test("application status transitions are validated and admin actions audited", () => {
  fresh();
  const app = DemoStore.listApplications({ kind: "cash" })[0];
  assert.throws(() => DemoStore.setApplicationStatus(app.id, "released"), /Cannot change/);
  DemoStore.setApplicationStatus(app.id, "under_review", { note: "Starting review" });
  DemoStore.setApplicationStatus(app.id, "additional_documents", { requiredDocuments: ["Proof of income"] });
  assert.deepEqual(DemoStore.getApplication(app.id).requiredDocuments, ["Proof of income"]);
  DemoStore.submitAdditionalDocuments(app.id);
  assert.equal(DemoStore.getApplication(app.id).status, "under_review");
  assert.throws(() => DemoStore.setApplicationStatus(app.id, "rejected", {}), /rejection reason/);
  DemoStore.setApplicationStatus(app.id, "approved", { remarks: "Approved on SAMPLE terms." });
  assert.equal(DemoStore.getApplication(app.id).status, "approved");
  DemoStore.setApplicationStatus(app.id, "released", { note: "Released (simulated)." });
  assert.equal(DemoStore.getApplication(app.id).status, "released");
  const audit = DemoStore.listAuditLog();
  assert.ok(audit.some((a) => a.entityId === app.id && a.action === "application.approved"));
});

test("suspended borrowers cannot submit applications or payments", () => {
  fresh();
  const product = DemoStore.listCashProducts({ activeOnly: true })[0];
  assert.throws(
    () => DemoStore.createCashApplication({ borrowerId: "BOR-0004", productId: product.id, amount: 10000, termMonths: 6 }),
    /suspended/
  );
  assert.throws(
    () => DemoStore.submitPayment({ borrowerId: "BOR-0004", applicationId: "APP-0005", amount: 100 }),
    /suspended/
  );
});

test("payment submission is pending, unique, and verification recalculates the balance", () => {
  fresh();
  const before = DemoStore.getLoanSummary("APP-0005");
  assert.ok(before.outstanding > 0);
  assert.throws(
    () => DemoStore.submitPayment({ borrowerId: "BOR-0001", applicationId: "APP-0005", amount: 2785 }),
    /pending payment/
  );
  // Verify the seeded pending payment, then submit a new one.
  DemoStore.verifyPayment("TXN-0001");
  const afterVerify = DemoStore.getLoanSummary("APP-0005");
  assert.equal(afterVerify.outstanding, Math.round((before.outstanding - 2785) * 100) / 100);
  const tx = DemoStore.submitPayment({ borrowerId: "BOR-0001", applicationId: "APP-0005", amount: 2785, channel: "E-wallet B" });
  assert.equal(tx.status, "pending");
  assert.throws(
    () => DemoStore.submitPayment({ borrowerId: "BOR-0001", applicationId: "APP-0005", amount: 2785 }),
    /pending payment/
  );
  DemoStore.verifyPayment(tx.id);
  const after = DemoStore.getLoanSummary("APP-0005");
  assert.equal(after.outstanding, Math.round((afterVerify.outstanding - 2785) * 100) / 100);
});

test("dashboard statistics are computed from shared records", () => {
  fresh();
  const a = DemoStore.getAdminStats();
  const s = DemoStore.getState();
  assert.equal(a.totalRegisteredBorrowers, s.borrowers.length);
  assert.equal(a.activeBorrowers, s.borrowers.filter((b) => b.status === "active").length);
  assert.equal(a.pendingLoanApplications, s.applications.filter((x) => ["submitted", "under_review", "additional_documents"].includes(x.status)).length);
  assert.equal(a.activeCashLoanProducts, s.cashProducts.filter((p) => p.active).length);
  assert.equal(a.activeInstallmentProducts, s.itemProducts.filter((p) => p.active).length);
  assert.equal(a.pendingPayments, s.transactions.filter((t) => t.status === "pending").length);
  DemoStore.setBorrowerStatus("BOR-0002", "suspended");
  assert.equal(DemoStore.getAdminStats().activeBorrowers, a.activeBorrowers - 1);
});

test("product changes reach the mobile marketplace lists", () => {
  fresh();
  const p = DemoStore.saveCashProduct({
    name: "Test Product", minAmount: 2000, maxAmount: 9000, terms: [3, 6],
    interestRate: 2, processingFee: 1, active: true
  });
  assert.ok(DemoStore.listCashProducts({ activeOnly: true }).some((x) => x.id === p.id));
  DemoStore.setCashProductActive(p.id, false);
  assert.ok(!DemoStore.listCashProducts({ activeOnly: true }).some((x) => x.id === p.id));
  assert.ok(DemoStore.listCashProducts().some((x) => x.id === p.id), "existing record retained");
});

test("state persists across store instances (refresh) and resets cleanly", () => {
  fresh();
  DemoStore.registerBorrower({ name: "Refresh Test", email: "refresh@example.com", phone: "0917 123 9999" });
  const count = DemoStore.listBorrowers().length;
  // A page refresh re-loads the module but keeps localStorage.
  const saved = memory.get(DemoStore.STORAGE_KEY);
  assert.ok(saved && JSON.parse(saved).borrowers.length === count);
  DemoStore.reset();
  assert.equal(DemoStore.listBorrowers().length, 48);
  assert.equal(DemoStore.getState().applications.length, 91);
});

test("subscribers are notified on changes", () => {
  fresh();
  let calls = 0;
  const off = DemoStore.subscribe(() => { calls += 1; });
  DemoStore.registerBorrower({ name: "Sub Test", email: "sub@example.com", phone: "0917 777 7777" });
  assert.ok(calls >= 1);
  off();
  const before = calls;
  DemoStore.registerBorrower({ name: "Sub Test 2", email: "sub2@example.com", phone: "0917 777 7778" });
  assert.equal(calls, before);
});

console.log("\n" + passed + " tests passed.");
