# Northbridge Lending — Design and Work Breakdown

**Version:** 1.0
**Date:** 2026-12-06
**Status:** Active
**Approval record:** Requesting user approved building to the brief in chat on 2026-12-06
(design v1.0 and this plan). Flagged per the approval-gate rule: development proceeded on
that explicit instruction rather than a separate sign-off meeting.

Standards read for this build: 00-Index v1.5, 01-Planning v1.0, 02-Design-and-Architecture
v1.2, 03-Coding v1.0, 04-Web-and-UX v1.1, 05-Documentation v1.0,
06-Permissions-and-Security v1.1, 07-File-Naming v1.0.

---

## 1. Executive Summary

A lending web/mobile app for salaried workers and small business owners. Borrowers
preview the full cost of a loan, apply in two steps, then track status, schedule and
payments. Loan officers review a filterable queue, approve/reject, disburse (mark
active), and record payments. Loans are never auto-approved: every application starts
`pending` and moves only through guarded transitions.

**Out of scope:** real payment-gateway/mobile-money charging, credit scoring or bureau
checks, document uploads, notifications (email/SMS), late fees/collections workflows,
e-signatures, and changing a loan's rate after approval.

## 2. UI/UX Design

Design direction (unslop): product = loans for salaried workers and small businesses;
character = calm, exact, a little warm; world = a printed loan ledger (warm paper,
ink, hairlines, tabular figures); moments = the inverted-green calculator amount and a
desktop hero ledger preview built from the calculator figures; signature = status shown
as dot + word, and every figure in tabular nums. Palette is provisional (no client brand
was supplied): paper `#faf8f4`, ink `#182420`, ledger green `#0c5a43`. Type: Georgia
display, system sans body. Icons: Lucide only, 16–18px, never emoji.

### Screen inventory per role

| Screen | Borrower | Loan officer | Primary device |
|---|---|---|---|
| Home + loan calculator | Yes | Yes | Phone first |
| Sign in / create account | Yes | Sign in only (accounts issued by seed script) | Phone |
| Apply (2 steps + cost review) | Yes | — | Phone |
| My loans dashboard + loan detail (schedule, history, pay) | Yes | — | Phone |
| Loan queue + portfolio summary + loan detail | — | Yes | Desktop first, works at phone width (stacked table rows) |

### Key flows

1. **Preview then apply:** calculator → monthly payment, interest, 1% fee, total →
   "start application" carries amount/rate/term into the form → step 2 repeats the full
   breakdown with an acknowledgement checkbox → submit creates a `pending` loan.
2. **Review:** officer filters queue by status/search → selects a loan → approve or
   reject in a confirmation dialog → mark active when disbursed.
3. **Repay:** borrower opens an active loan → pays the next installment (exact amount on
   the button) → payment allocates to earliest installments; duplicate submissions are
   idempotent; the loan becomes `paid` when the balance reaches zero.

### Error and dead-end paths

Failed submission keeps the draft (saved on-device) and shows the server message inline;
expired session returns 401 and the app returns to sign-in; a borrower opening another
borrower's loan gets 403; illegal status transitions get 409 with the permitted moves;
empty queues/loans show a plain empty state with the next action.

### Responsive and accessibility

Mobile-first at 360px, breakpoints at 768px+. Touch targets ≥44px (48px inputs),
16px input text, `:focus-visible` rings, labels bound with `for`/`id`, `aria-invalid` +
described-by errors shown on blur/submit (not while typing), native `<dialog>` with Esc
dismiss, semantic tables that stack with `data-label`s under 768px, reduced-motion
support. One filled primary button per screen region.

## 3. System Architecture

```
Browser (React SPA, mobile-first)
  │  HTTPS/JSON, Bearer JWT          ┌─────────────┐
  ├─────────────────────────────────▶│ Express API │──▶ PostgreSQL (prod)
  │  /api/*                           │  routes →    │──▶ In-memory demo store
  │                                   │  controllers │    (only when DATABASE_URL unset)
  │  static dist/ in production      └─────────────┘
  └─────────────────────────────────▶  (same Express process serves client/dist)
```

One deployable process serves API and built client. No WebSockets (polling/refresh is
enough at this scale). Pattern used: a storage **adapter** (Postgres vs memory demo
store behind one interface) because the app must run demo-first today and Postgres in
production without code changes. No repository/CQRS layers beyond that.

## 4. Tech Stack

| Choice | Why |
|---|---|
| React 18 + esbuild-wasm | Component UI; wasm bundler because Rollup's native binary is blocked by Application Control on the dev machine (documented in README) |
| Node.js 20+ / Express 4 | Requested stack; small, well-understood API surface |
| PostgreSQL (`pg` pool) | Requested stack; relational loan/installment/payment integrity, transactions |
| bcryptjs + short-lived JWT | Password hashing and stateless role-checked sessions; role taken only from the stored user record |
| No payment gateway | Recorded payments only in this scope; provider would sit behind the payment service |

Expected load: a single-lender book (hundreds–thousands of loans). Server-side paging
on every growing list from day one.

## 5. Database Schema

PostgreSQL, integer cents for money, tables `users`, `loans`, `installments`,
`payments`, `audit_logs` — full DDL in `database/schema.sql`, generated detail in
`docs/Database-Map.md`. Constraints mirror the API validation (amount/rate/term ranges,
status vocabulary, unique loan sequence and payment idempotency key) so bad data cannot
be written directly either.

### Access matrix

| Data | Borrower | Loan officer (admin) |
|---|---|---|
| Own user record | View | View all |
| Own loans + installments + payments | View, create application, record own payment | View all |
| Other borrowers' loans | No access (403) | View |
| Loan status transitions | No access | Approve/reject (from pending), mark active (from approved), reject (from approved) |
| Portfolio summary | No access | View |
| Audit log | — | Written by system on every decision/payment |

## 6. API Design

REST under `/api`, JSON, `{ error }` envelope from one error middleware. Endpoints:
auth register/login/me, calculator preview, loan create/mine/get, payments, admin list/
status/summary, health. Full generated list: `docs/API-Endpoints.md`. List endpoints
take validated `limit`/`offset` and return `total`. Named permissions gate routes
(`loans:apply`, `loans:view-own`, `payments:create-own`, `loans:review`,
`loans:pay-any`, `portfolio:view`).

## 7. Frontend Architecture

Single-page React app (`client/src/App.jsx`, sectioned components) with view state
instead of a router; `api.js` holds the token and error mapping; `utils.js` mirrors the
server amortisation for instant preview only (server recomputes authoritatively).
Screens were rendered and audited after the first working version (unslop light pass:
hero composition, duplicate CTAs, money-input spacing — see delivery summary).

## 8. Security

Always: TLS in production (terminated at the host proxy), bcrypt password hashing,
JWT expiry (12h), rate limiting on auth (30/15min) and API (300/min), helmet headers,
explicit CORS origin list (never wildcard), validation before queries, parameterized
SQL only, no personal data or secrets in logs, audit log for admin actions, secrets only
in env vars, loopback bind by default, health endpoint checks the database.
Role/status fields from request bodies are ignored; admin accounts come only from the
seed script. This is a financial-data system: before go-live, run the code audit
(sign-in, authorization, payments) required by the Permissions Standard and a restore
test of backups (both deferred here — no production data exists yet).

Deferred until real volume justifies it (stated plainly): distributed rate limiting,
stronger token revocation (server-side sessions), malware scanning (no uploads in scope).

## 9. Deployment

Stdout: one Node process; build client, set env, run `npm run start`. Behind a reverse
proxy for TLS in production; bind stays on loopback. Handover: the project owner keeps
the domain, hosting, repository and credentials; `server/example.env` lists every
variable by name (no values). No hosting or infrastructure was changed by this build —
nothing was deployed.

## 10. Development Phases and Acceptance Criteria

| # | Phase | Acceptance (observable) | Sign-off |
|---|---|---|---|
| 1 | Money core | Unit tests: schedule principal sums exactly, final installment absorbs rounding, 1% fee, transition table has no pending→active/paid path | Tests pass |
| 2 | API + storage | E2E: borrower cannot read another's loan (403); application created `pending` even if client sends `status:'active'`/`role:'admin'`; payments idempotent; summary counts change | E2E checks pass |
| 3 | Client screens | Calculator numbers match server preview; application review shows breakdown before submit; dashboard shows balance/next due/history/badges; admin filter + approve/reject/active + pay work at 360px and desktop | Rendered and screenshotted |
| 4 | Docs | Maps regenerated; this document and README match the code | Counts checked |

## 11. Risks

- Financial/identity data misuse — mitigated by server-side borrower scoping, permission
  checks, hashed passwords, audit logging; residual risk accepted for demo scope.
- Money rounding errors — integer cents, tested schedule sums, server-authoritative math.
- Demo-mode confusion — in-memory store is labelled in health/startup/logs and resets on
  restart; production requires `DATABASE_URL` plus a changed `JWT_SECRET`.
- Rate changes after approval — out of scope; the officer confirms the rate before
  approval and the stored schedule is the contract shown to the borrower.

## 12. Work Breakdown Structure

**Project:** Northbridge Lending web/mobile app · **Priority:** High ·
**Status:** Development (this build) · **Documents:** this design v1.0

| Task | Description | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|
| Money core | Amortisation in cents, fee, schedule, transition guard + unit tests | High (est.) | 6h (est.) | Backend Dev 1 | Done |
| API + storage | Express routes/controllers/services, Postgres + memory stores, auth/RBAC, audit log | High (est.) | 12h (est.) | Backend Dev 1 | Done |
| Calculator + apply flow | Preview UI, two-step application, draft saving, cost review + acknowledgement | High (est.) | 8h (est.) | Frontend Dev 1 | Done |
| Borrower dashboard | Balances, next due, schedule/history tables, pay dialog | High (est.) | 8h (est.) | Frontend Dev 1 | Done |
| Admin queue | Portfolio summary, filterable paged queue, confirm dialogs, payment recording | High (est.) | 8h (est.) | Frontend Dev 1 | Done |
| UX pass + verify | Render at phone/desktop widths, unslop light pass, E2E API checks, rebuild | Medium (est.) | 4h (est.) | Frontend Dev 1 | Done |
| Docs | README, this document, generated code maps | Medium (est.) | 3h (est.) | Backend Dev 1 | Done |

Hours are estimates (`est.`); dates are not invented — all tasks were completed in the
2026-12-06 build session and verified against the running code.
