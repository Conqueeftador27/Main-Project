# Northbridge Lending

A web/mobile lending application for **salaried workers and small business owners**:
borrowers preview loan costs, apply, track approvals and repayments; loan officers
review applications, move loans through their states, and record payments.

Stack: **React** (Vite replaced by an esbuild-wasm build — see Notes), **Node.js/Express**,
**PostgreSQL**. When `DATABASE_URL` is not set, the API runs on a seeded in-memory demo
store with the same rules, so the app can be tried immediately with no database install.

## Quick start (demo mode, no database needed)

```powershell
npm run install:all     # installs server/ and client/ dependencies
npm run build           # builds the client into client/dist
npm run start           # API on http://127.0.0.1:4000 — also serves the built client
```

Open <http://127.0.0.1:4000>. Demo data resets whenever the server restarts.

For development with hot rebuilds, use two terminals:

```powershell
npm run dev:server      # API on :4000 (node --watch)
npm run dev:client      # client on http://127.0.0.1:5173, /api proxied to :4000
```

### Demo accounts (local development only — change before any real deploy)

| Role | Email | Password |
|---|---|---|
| Borrower (Amina Otieno, business owner) | `borrower@example.com` | `Borrower123!` |
| Borrower (Daniel Kamau, salaried) | `daniel@example.com` | `Borrower123!` |
| Loan officer / admin | `officer@example.com` | `Officer123!` |

The sign-in screen has "Fill borrower demo" / "Fill officer demo" buttons.

## PostgreSQL setup (production mode)

1. Create a database and a least-privilege app user (not an admin account).
2. Copy `server/example.env` to `server/.env` and fill in `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`.
3. Apply the schema and seed demo users:

```powershell
npm run migrate         # applies database/schema.sql
npm run seed            # creates the demo borrower/officer accounts above
npm run build
npm run start
```

With `DATABASE_URL` set, the API logs `mode=postgres` at startup and `GET /api/health`
reports real database connectivity.

## What is built

| Requirement | Where |
|---|---|
| Loan calculator (amount, rate, term → monthly payment, total interest, 1% fee, schedule preview) | Home page calculator; `POST /api/calculator/preview` |
| Loan application form (borrower details, income, employment/business type, amount, term, purpose) | Borrower → Apply, two steps with a review screen showing the full cost breakdown and an acknowledgement checkbox |
| Borrower dashboard (active loans, remaining balance, next due date, payment history, status badges) | Borrower → My loans; server-paged `GET /api/loans/mine` |
| Admin queue (filterable applications/loans, approve/reject, status updates, payment recording) | Officer → Loan queue; `GET /api/admin/loans`, `PATCH /api/admin/loans/:id/status`, payments endpoints |
| Loan records (ID, borrower, principal, rate, term, status, dates, installment schedule) | `loans` + `installments` tables; integer cents everywhere |
| Authentication + role-based access (borrowers only see their own data) | JWT bearer tokens; named permissions (`loans:review`, `portfolio:view`, …); borrower scoping enforced server-side |
| Clear interest/fee breakdown before submission; never auto-approve | Applications are always created `pending`; legal transitions are `pending → approved/rejected`, `approved → active/rejected`, `active → paid` (on final payment) |
| Clean, high-trust UI, tabular numbers | Ledger-styled design system; `tabular-nums` on every figure; mobile-first layout |

Status badges always pair a dot with a word (never colour alone). Every admin decision
and payment is written to `audit_logs`.

## Tests

```powershell
npm test                # server unit tests: amortisation sums, transitions, allocation
```

An end-to-end API check (login, cross-borrower 403s, no-auto-approve, transition guards,
idempotent payments, register-ignores-role) was run against the demo store during
development; all 17 checks passed.

## Project layout

```
client/    React app (src/App.jsx screens, src/styles.css design system)
           scripts/build.mjs — esbuild-wasm build + dev server with /api proxy
server/    config/ controllers/ middleware/ routes/ services/ storage/ utils/
           scripts/ (migrate, seed)  tests/
database/  schema.sql (users, loans, installments, payments, audit_logs)
docs/      Design-and-WBS document + generated code maps (scripts/generate-maps.mjs)
```

## Notes and limits

- **Bundler:** the client builds with esbuild-wasm instead of Vite/Rollup because this
  development machine blocks Rollup's unsigned native binary (Windows Application
  Control, `ERR_DLOPEN_FAILED`). The wasm build runs anywhere Node 20+ runs; swapping
  back to Vite on a machine that allows native binaries only requires changing
  `client/scripts`.
- **Demo store:** without `DATABASE_URL` all data is in memory and resets on restart.
  The borrower/officer accounts above exist only in demo mode or after `npm run seed`.
- **Payments are recorded, not charged.** There is no payment gateway, mobile-money
  provider, email/SMS notification, credit-scoring, document upload, or late-fee logic.
  A payment provider would slot in behind the existing payment service functions.
- **Rates:** the application stores the borrower's preview rate; a loan officer confirms
  the final rate before approval (changing the rate after approval is out of scope here).
- **Fees:** one disclosed origination fee of 1% of principal. The calculator and the
  application review screen show principal, interest, fee and total before submission.
- Amounts are USD-formatted in the UI; `annual_rate_pct` is a percentage per year.
  Limits: $100–$100,000, 0–36%, 1–60 months (enforced on the server and in the schema).

## Documentation

- `docs/Northbridge-Lending-Design-and-WBS.md` — design, access matrix, phases, risks.
- `docs/API-Endpoints.md`, `docs/Code-Map.md`, `docs/Database-Map.md`,
  `docs/Frontend-Maps.md` — generated maps. Regenerate with
  `node scripts/generate-maps.mjs` after changing routes, tables or frontend files.
