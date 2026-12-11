# Integration & Testing Report

**Project:** Philippine Lending Marketplace (SAMPLE demo)
**Date:** 2026-12-08
**Scope:** Connect `prototypes/mobile-demo/` (borrower) and `prototypes/admin-portal/` (admin) to one shared data source.
**Result:** Complete. Both interfaces read and write the same records; changes synchronize across tabs in both directions.

---

## 1. What the inspection found

| Question | Finding (before this work) |
|---|---|
| Frontend technologies | Plain HTML/CSS/vanilla JS. No build step for the prototypes. |
| Backend | NestJS modular monolith in `apps/api/` with an **in-memory sandbox store** (`StoreService`); data resets on restart. No PostgreSQL/Docker/`DATABASE_URL` in this environment. |
| API endpoints | 103 endpoints for the production-shaped flows (auth, applications, loans, payments, items, privacy, …). None were consumed by the prototypes. |
| Database / storage | Prisma schema exists; sandbox runtime uses memory. No database available here. |
| Authentication | API JWT + OTP + MFA for the production apps; the prototypes had no real auth (demo flows only). |
| Data models | Separate and duplicated: the mobile demo used its own `CASH_PRODUCTS`, `ITEMS` and `S` state; the admin portal used its own `SEED` (different borrowers and loan IDs). |
| Demo data | Three different borrower sets (`Maria Dela Cruz` in the portal launcher, `Maria Dela Cruz/Juan Santos/Liza Reyes` in admin `SEED`, mobile hard-coded profile) with no shared IDs. |
| Routes | Mobile: hash-less in-page router. Admin: `location.hash` views. The admin `app.js`/`styles.css` were **orphaned** — `index.html` was a launcher page that did not load them. |
| Persistence | None. Refresh reset both demos. |

**Integration gaps:** no shared records, no persistence, no synchronization, no cross-interface IDs, and no way for admin decisions to reach the borrower.

## 2. Architecture chosen

The brief allows a shared demo data service when the prototypes are static. That fits this repo best:

```
prototypes/
├── shared/
│   ├── demo-store.js     ← single data source (localStorage + sync)
│   └── README.md         ← data model + API reference
├── mobile-demo/          ← borrower UI  ──┐
│   └── app.js                            ├── both call DemoStore
└── admin-portal/                        ──┘
    └── app.js
```

- **Shared data layer:** `prototypes/shared/demo-store.js` (browser global `DemoStore`, also importable in Node for tests).
- **Persistence:** `localStorage`, versioned key `plm.demo.marketplace.v1`. Refresh keeps all records.
- **Synchronization:** `storage` events + `BroadcastChannel('plm-demo-sync')`; each app re-renders its live views on change. In-tab subscribers update immediately.
- **No separate mock arrays:** both interfaces call the same store for borrowers, products, applications, payments, notifications and statistics.
- **The NestJS API was left untouched.** It is a production-shaped sandbox with its own auth and in-memory data; wiring static prototypes to it would add a runtime dependency and duplicate its models without a database. The demo store is the integration layer for this static demo, as the brief permits. The production API remains the reference for real RBAC/entity scoping.

## 3. Shared data model

`borrowers · cashProducts · itemProducts · applications · transactions · notifications · auditLog · counters · meta`

| Record | ID format | Notes |
|---|---|---|
| Borrower | `BOR-0001` | profile, status (`active/suspended/flagged`), KYC status, registration/verification dates |
| Cash product | `CASH-0001` | min/max/step, terms, SAMPLE rate + fee, active flag |
| Item product | `ITM-0001` | price, stock, terms, SAMPLE rate + fee, category, art key or uploaded image, active flag |
| Application | `APP-0001` | borrower, kind (`cash`/`item`), frozen product snapshot + quote, schedule, status history, documents, required documents, remarks, offer acceptance, delivery status |
| Transaction | `TXN-0001` | borrower, application, amount, channel, reference, `pending/verified/rejected` |
| Notification | `NTF-0001` | audience (`borrower`/`admin`), borrower/application links, read flag |
| Audit entry | `AUD-0001` | actor, action, record, details, timestamp |

Application statuses follow the brief: `draft, submitted, under_review, additional_documents, approved, rejected, cancelled, released`, enforced by an explicit transition graph.

## 4. Integration matrix

**Borrower → Admin**

| Borrower action | Admin sees |
|---|---|
| Register + OTP + profile | New borrower row (status, KYC, registration date), dashboard count, `borrower.registered` audit entry, notification |
| Submit cash application | Loan Management row + detail (borrower, amount, product snapshot, term, documents), pending count |
| Submit installment application | Installment Management row + item, price, term, address |
| Submit additional documents | Status returns to under review; “New document submission” notification |
| Submit payment | Payments row `pending`, loan summary, pending count |
| Accept/decline offer | Status history entry; admin “Offer accepted” notification |

**Admin → Borrower**

| Admin action | Borrower sees |
|---|---|
| Approve / reject / request documents / release | Application status, timeline, admin remarks, document requirement, offer, or released loan |
| Create / edit / activate / deactivate products | Marketplace updated (new products appear, deactivated ones disappear); existing applications keep frozen pricing |
| Suspend / activate / flag borrower | Status banner; suspended accounts cannot submit applications or payments |
| Verify / reject payment | Payment history status and recalculated outstanding balance |
| Update delivery status | Delivery tracking timeline |

## 5. Dashboard statistics

All admin dashboard figures are computed from the shared records (`getAdminStats()`): total/active borrowers, pending/approved/rejected applications, active cash and installment products, simulated releases, outstanding balance, pending/verified payments, overdue accounts. No static counters remain.

## 6. Testing

### Automated (headless)
`npm run demo:test` → **10/10 passed**: seed consistency, registration + duplicate prevention, application creation + frozen pricing + duplicate block, status transitions + required reasons + audit, suspended-account blocking, pending payment uniqueness + balance recalculation, dashboard stats, product visibility, persistence/reset, subscribers.

### Browser end-to-end (two tabs, real Chrome)

| # | Scenario | Evidence | Result |
|---|---|---|---|
| 1 | New borrower | Registered “Ana Lim” via mobile (`BOR-0005`, OTP `123456`, profile). Admin dashboard went to 5 borrowers; Borrowers table showed `BOR-0005 · Active · KYC pending · 08 Dec 2026`. | **Pass** |
| 2 | Cash loan | Mobile submitted `APP-0007` (Salary Loan ₱20,000 · 6 mo). Admin approved with a note. Mobile tracking changed to **Approved** with the note; offer accepted; admin released; mobile showed the released loan. | **Pass** |
| 3 | Installment | Mobile submitted `APP-0008` (43-inch Smart TV). Admin requested “Proof of address, Delivery location photo” with a note. Mobile showed the requirement + submit action; after submitting, admin saw “under review”. | **Pass** |
| 4 | Product management | Admin created `CASH-0004 · OFW Family Loan` (₱8k–₱60k, 6/12/18 mo). It appeared in the mobile cash list. Deactivating hid it; activating restored it. | **Pass** |
| 5 | Payment | Mobile submitted `TXN-0004` (₱3,766.67, pending). Admin verified it. Mobile balance went from **₱22,600.00 to ₱18,833.33**; first installment marked paid; history shows verified. | **Pass** |
| 6 | Cross-tab sync | Both tabs stayed open through all of the above; each side updated without reload. Reset restored the seed and cleared the stale mobile session. | **Pass** |
| + | Item image upload | Admin uploaded a PNG for a new item; mobile catalog rendered the uploaded image. | **Pass** |
| + | 360 px layout | No page-level horizontal overflow on either interface. | **Pass** |
| + | Console | No errors from the demo pages (only the browser extension's own CSP message). | **Pass** |
| + | Reset | Restored 4 borrowers, 6 applications, 3 transactions, 9 products, revision 1 — no duplicates. | **Pass** |

### Defects found and fixed during testing
1. `prototypes/admin-portal/index.html` was a launcher while its portal script was orphaned → restored the portal shell; the launcher is preserved as `launcher.html`.
2. Money inputs used `min="1" step="100"`, so ₱8,000 was rejected (valid values were 1 + n×100) → `step="any"`.
3. The mobile receipt showed “Pending verification” even after verification → now derives from the transaction status.
4. The Node store test hung because `BroadcastChannel` kept the event loop alive → the channel is created only in a browser context.
5. Suspended borrowers only saw a banner; apply/pay buttons are now disabled with an explicit notice.

## 7. Data integrity & security notes

- Unique IDs come from persisted counters; status transitions, rejection reasons, document requests, amount ranges, terms, stock, active products and account status are validated in the store.
- Duplicate applications (same borrower + product while active) and duplicate pending payments are blocked.
- Outstanding balance = total payable − verified payments; schedules recompute from verified transactions.
- Admin and borrower actions are recorded in the audit log; notifications reference the correct borrower/application.
- **This is a demo, not a security boundary.** `localStorage` can be edited by the user and the admin UI is a separate page; production uses the NestJS API's server-side roles and entity scoping. No real money, payment gateway or personal data is involved, and all financial figures are labeled SAMPLE.

## 8. Known limitations

- Cross-tab writes use read-modify-write without a lock; two simultaneous writes could race (single-user demo).
- Cross-tab sync on `file://` depends on the browser; use the HTTP dev server for reliable behavior.
- Admin-only modules (complaints, privacy, entity, reports) remain admin-side demo content; they do not exist in the borrower app and therefore have no shared counterpart.
- The production API, database and apps were intentionally not modified.

## 9. How to run

```powershell
# from the repo root
npm run demo:dev        # static server on http://127.0.0.1:8080
# open:
#   http://127.0.0.1:8080/prototypes/mobile-demo/
#   http://127.0.0.1:8080/prototypes/admin-portal/
npm run demo:test       # headless shared-store integration tests
```

Open both demos in separate tabs to watch synchronization. “Reset demo data” in either interface restores the original SAMPLE dataset.

## 10. Acceptance criteria

| Criterion | Status |
|---|---|
| Borrower registers in the mobile app | ✅ |
| Registered borrower appears in the admin portal | ✅ |
| Borrower submits cash loan applications | ✅ |
| Admin reviews and approves/rejects | ✅ |
| Borrower sees admin decisions | ✅ |
| Admin manages products shown in the marketplace | ✅ |
| Borrower submits installment applications | ✅ |
| Borrower and admin see consistent payment records | ✅ |
| Dashboard statistics reflect shared data | ✅ |
| Both interfaces remain functional independently | ✅ |
| Data persists after refresh | ✅ |
| Changes synchronize between interfaces | ✅ |

## 11. Files changed

**Added**
- `prototypes/shared/demo-store.js` — shared data service
- `prototypes/shared/README.md` — data model + API
- `scripts/serve-prototypes.mjs` — static dev server
- `scripts/demo-store-test.mjs` — headless integration tests
- `prototypes/admin-portal/launcher.html` — original launcher, preserved
- `docs/Integration-Report.md` — this report

**Updated**
- `prototypes/mobile-demo/index.html`, `app.js`, `styles.css`
- `prototypes/admin-portal/index.html`, `app.js`, `styles.css`
- `package.json` (`demo:dev`, `demo:test`)
- `README.md`, `docs/System-Guide.md`
