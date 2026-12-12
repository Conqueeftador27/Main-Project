# Shared demo data service (`prototypes/shared/demo-store.js`)

One persistent data source shared by the **mobile borrower demo** and the **admin portal demo**.

- **No build step, no backend.** The prototypes are static HTML/JS; this is the shared demo data layer the integration brief allows for that case.
- **Persistence:** browser `localStorage`, key `plm.demo.marketplace.v1` (versioned).
- **Synchronization:** `storage` events plus `BroadcastChannel('plm-demo-sync')`, so a change made in one tab re-renders the other.
- **SAMPLE data only.** No real accounts, money movement or payment gateways. This is not the production API and is not a security boundary.

## Loading

```html
<script src="../shared/demo-store.js"></script>
<script src="app.js"></script>
```

The store exposes `window.DemoStore` in the browser and `module.exports` in Node (used by `scripts/demo-store-test.mjs`).

## Seeded records

| Type | IDs | Examples |
|---|---|---|
| Borrowers | `BOR-0001` … `BOR-0004` | Maria Dela Cruz, Juan Dela Cruz, Maria Santos, Pedro Reyes (suspended) |
| Cash products | `CASH-0001` … `CASH-0003` | Salary Loan, Small Business Loan, Emergency Loan |
| Item products | `ITM-0001` … `ITM-0006` | Smartphone, Laptop, Refrigerator, Smart TV, Washing Machine (0 stock), Microwave |
| Applications | `APP-0001` … `APP-0006` | Submitted, under review, approved, rejected, released (cash), released (item) |
| Transactions | `TXN-0001` … `TXN-0003` | Pending, verified, rejected |

New records continue the same counters (`BOR-0005`, `APP-0007`, `TXN-0004`, …). `DemoStore.reset()` restores the seed exactly (no duplicates).

## API overview

**Core**
`getState()`, `subscribe(listener) → unsubscribe`, `reset()`, `quote(principal, months, ratePct, feePct)`

**Borrowers**
`listBorrowers()`, `getBorrower(id)`, `findBorrowerByContact(email, phone)`,
`registerBorrower({name, phone, email})`, `verifyOtp(id)`,
`updateBorrowerProfile(id, patch)`, `setBorrowerStatus(id, status)`, `setBorrowerKyc(id, status)`

**Products**
`listCashProducts({activeOnly})`, `listItemProducts({activeOnly})`,
`saveCashProduct(input)`, `setCashProductActive(id, active)`,
`saveItemProduct(input)`, `setItemProductActive(id, active)`

**Applications**
`listApplications(filter)`, `getApplication(id)`,
`createCashApplication(input)`, `createItemApplication(input)`,
`setApplicationStatus(id, status, options)`, `acceptOffer(id)`, `cancelApplication(id)`,
`submitAdditionalDocuments(id)`, `setDeliveryStatus(id, status)`, `APPLICATION_TRANSITIONS`

**Payments**
`listTransactions(filter)`, `submitPayment(input)`, `verifyPayment(id, note)`,
`rejectPayment(id, note)`, `getLoanSummary(applicationId)`

**Notifications / admin**
`listNotifications(audience, borrowerId)`, `unreadCount(audience, borrowerId)`,
`markNotificationRead(id)`, `markAllNotificationsRead(audience, borrowerId)`,
`getAdminStats()`, `listAuditLog()`

## Rules enforced by the store

- Application status moves only along the allowed graph (`submitted → under_review → additional_documents → approved → released`, plus `rejected`/`cancelled` where allowed). Rejection needs a reason; document requests need at least one document.
- Existing applications keep a frozen `productSnapshot` and their original quote, so later product edits never reprice them.
- One active application per borrower + product; one pending payment per loan.
- Only **verified** transactions reduce a balance. `outstanding = totalPayable − verified payments`.
- Borrower account `suspended` blocks new applications and payments; `flagged` is visible but does not block.
- Every admin and borrower action is written to `auditLog`; borrower/admin notifications reference the borrower/application IDs.
- Input is validated (required fields, positive amounts, product amount ranges, allowed terms, stock, active products).

## Demo limitations

- `localStorage` is per browser/profile and is not a secure store: the admin UI is a separate demo surface, not an authorization boundary. The production API keeps server-side roles and entity scoping.
- Two tabs writing at the exact same moment could race on the read-modify-write cycle. Fine for a single-user demo; a real backend would use transactions.
- Cross-tab sync on `file://` depends on the browser; serve over HTTP (`npm run demo:dev`) for reliable behavior.
