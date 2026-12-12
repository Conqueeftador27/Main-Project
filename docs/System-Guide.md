# System Guide — Philippine Lending Marketplace

**Last verified:** 2026-12-13 (pricing capping tests, API build, and code maps run locally; live HTTP smoke not rerun)
**Read this first in a new session**, then the relevant generated map — do not re-scan the repo.

## How the system fits together

One platform, two regulated entities (SEC company first; CDA cooperative deferred). A NestJS modular-monolith API serves borrower/lender mobile + web clients and the staff admin web. Every financial/personal record is scoped by `entity_id`; the licensed entity is always the counterparty of record. Compliance modules (pricing/disclosure engine, privacy center, FCPAM complaints, collections guardrails, regulator reports) are designed in `docs/Regulatory-Design-and-Compliance.md` and land per the Backlog milestones — several are gated on counsel decisions (REG-D01…D11) and are intentionally **not** built yet.

## Repository layout

| Path | What it is |
|---|---|
| `apps/api/` | NestJS API (the only scaffolded app so far) — see `apps/api/README.md` |
| `apps/admin-web/` | Working M14 slice vs sandbox API (sign-in+MFA, dashboard, applications/KYC/loans/book+confirm/payments/collections/complaints/privacy queues, reports CSV, license/approval/pricing settings); esbuild-wasm scripts (Rollup native blocked on this machine) |
| `apps/borrower-web/` | Working M14 slice (OTP sign-in, KYC document uploads + statuses, quote→apply→affordability→disclosure ack, loans/payment intents, item financings, complaints, privacy center) |
| `apps/mobile/` | M13 borrower flows implemented (OTP, quote, apply/affordability/submit, disclosure ack, loans, payments, items, privacy, complaints, KYC document uploads) — deps installed standalone + typecheck clean (2026-12-06); emulator run pending SDK |
| `prototypes/mobile-demo/`, `prototypes/admin-portal/` | Connected static demos (visual/behavioral reference; SAMPLE data) sharing `prototypes/shared/demo-store.js` — run with `npm run demo:dev` |
| `docs/` | Hand-written guides + Decision Log; `docs/generated/` holds script-generated maps |
| `scripts/generate-code-maps.mjs` | Regenerates the maps below (`npm run maps` from repo root) |

## Counts (from generator, 2026-12-13)

- API source files scanned: **87**
- HTTP endpoints: **157** → `docs/generated/API-Endpoints.md`
- Exported declarations: **229** → `docs/generated/Code-Map.md`

Re-run `npm run maps` after changing routes/controllers; update the counts above by hand in the same session.

## Run (sandbox)

```powershell
npm.cmd install         # from repo root (npm workspaces; pnpm binary spawn fails on this machine — deferred)
npm.cmd run api:dev     # http://127.0.0.1:4000/api/v1/health
npm.cmd run api:test    # Jest unit tests
npm.cmd run api:build   # tsc build to apps/api/dist
npm.cmd run demo:dev    # connected prototypes: http://127.0.0.1:8080
npm.cmd run demo:test   # shared demo-store integration tests (headless)
```

Sandbox logins: `admin@example.com` / `Admin123!`, `borrower@example.com` / `Borrower123!` (override via `SEED_ADMIN_PASSWORD` / `SEED_BORROWER_PASSWORD`). OTP codes are returned in sandbox mode only.

## Conventions that bite if ignored

- **Server-side roles only.** Permissions come from store assignments (`user_entity_roles`), never from request bodies — DTOs have no role field and the validation pipe whitelists.
- **Entity scope is enforced in services** (`assertEntityAccess`), after permission guards. One missed filter is a cross-entity leak.
- **Sandbox store is in-memory** (`StoreService`): data resets on restart. Prisma client generation succeeds and `PrismaService` probes real connectivity when `DATABASE_URL` is set, but migrations + replacing the in-memory store with Prisma queries wait for database provisioning — **no PostgreSQL/Docker/`DATABASE_URL` exists in the current dev environment** (checked 2026-12-06), so `/health` honestly reports `not_configured` until one is provided. Known exception: 4 high audit findings in Prisma's CLI/dev chain (`@prisma/config`/`effect`/`deepmerge-ts`), fixable only via the breaking Prisma 7 upgrade — scheduled with DB provisioning; runtime client path is unaffected. The initial migration SQL is generated + schema-validated (`prisma/migrations/20261206000000_init/`), and `npm run smoke` boots the built API for a 5-check HTTP pass (health/login/OTP/quote).
- **Pricing engine** (`pricing` module): Decimal arithmetic, outstanding-balance default (flat configurable per version pending REG-D02), bisection-solved EIR. Covered SAMPLE cash quotes (≤ ₱10,000, ≤ 4 months) automatically lower nominal rate, fee and disclosed penalty when needed; the quote reports adjustments and disclosure freezes the adjusted schedule. Product versions remain unchanged and unsafe adjusted offers still block. Coverage does not yet distinguish secured/specific-purpose loans, and accrued penalties/100% lifetime cost are not enforced after booking — **not production-ready**. No credit-card or general-loan cap is assumed. Seed terms are SAMPLE until D-06/REG-D03 are signed.
- **Applications** (`applications` module): draft → affordability (pass/fail + reason codes; fail auto-declines at submit with appeal path) → submission freezes a pricing disclosure → borrower acknowledgement gates approval → maker≠checker + approval-limit/co-approval enforcement. Status history is written on every transition.
- **Loans/payments** (`loans`, `payments` modules): booking copies the frozen disclosure schedule; disbursement initiation goes through the `PAYMENT_PROVIDER` adapter (sandbox default; `paymongo` = Transfers V2 client with InstaPay ≤₱50k / PesoNet routing — live keys untested until contracting); confirmation is maker≠checker **or** a signature-verified PayMongo webhook (HMAC over `timestamp.rawBody`, event-id deduped, `POST /loans/disbursements/webhook/paymongo` — needs `PAYMONGO_WEBHOOK_SECRET` and raw-body enabled in `main.ts`); payment intents are idempotency-keyed, hosted checkout sessions are created via the same provider adapter (`POST /payments/:id/checkout-session`, sandbox placeholder URL until live keys), and `checkout_session.payment.paid` callbacks are signature-verified + event-deduped (`POST /payments/webhooks/paymongo`, shared allocation path), while webhook replays never double-post (allocations fee→interest→principal SAMPLE v1 pending D-07; reversal reopens the loan). A screenshot is never proof — only verified provider results allocate.
- **Notifications** (`notifications` module): in-app inbox records created on application submit/approve/reject, loan disbursement, and verified payments; own-only list/read/read-all endpoints feed the borrower-web and mobile cards.
- **User administration** (`/api/v1/admin/users`): entity-scoped list/detail (secret-free), suspend/reactivate with self-lockout guard — suspended users' existing tokens stop authenticating immediately.
- **Items** (`items` module): merchants/catalog/stock, financing via the item product's frozen disclosure, delivery decrements stock, ownership transfers only on a fully paid linked loan (legal form still REG-D09-gated).
- **Complaints/collections/reports** (`complaints` module): FCPAM timers (ack 2bd / resolve 30d), disputed-charge suspension, DPD bucketing, allowlisted collection templates with borrower-only addressing (no contact fields exist), complaint-statistics + aging report endpoints.
- **Auth hardening (M16 partial):** OTP requests throttled (3 per 10 min per mobile), password lockout after 5 failures (15 min, audit-logged), HTTP integration tests (`src/app.integration.spec.ts`) covering health/401/403/login/OTP and the full borrower journey (apply → affordability → disclosure ack → approve → book → disburse → checkout → pay → notifications). External pre-go-live security audit and backup-restore drill still pending provisioned infrastructure.
- **Staff MFA (TOTP)** lives in `auth` (`/auth/mfa/enroll|enable|verify`): password login returns a 5-minute MFA challenge once enabled. **Approval limits** (`/entities/:id/approval-limits`, `/approval-check`) read SAMPLE seed values — real values are Decision D-09.
- **M6 identity/privacy** (`identity` + `admin` controllers): document vault validates by magic bytes (PNG/JPEG/PDF) with SHA-256 hashes and 5-minute signed content URLs (sandbox base64 storage — swap for object storage at provisioning); the consent ledger is append-only per purpose (withdrawal wins), and lender-account creation is flagged REG-D01-gated. Privacy-request SLA is a 15-day placeholder timer pending counsel (REG-D10); breach incidents carry the 72-hour clock fields.
- **Gated modules are absent on purpose:** pricing/disclosure engine (M7, REG-D02/D03), lender marketplace (M12, REG-D01), item financing legal form (M11, REG-D09). Do not improvise them.
- **Money rules:** server-side decimal at pricing milestones; a payment screenshot is never proof of payment; posted records immutable (reversals only).
- **Secrets:** names only in docs (`AUTH_JWT_SECRET`, `OTP_PEPPER`, `DATABASE_URL`, `CORS_ORIGIN`, `API_HOST`, `API_PORT`, `SEED_*_PASSWORD`); values live in untracked `.env` (see `apps/api/example.env`). Production boot fails without `AUTH_JWT_SECRET`.
- **Maps vs guides:** `docs/generated/*` are script output (never hand-edit); this guide + `apps/api/README.md` are hand-maintained explanations.

## Where to go next

- Product/regulatory truth: `docs/Regulatory-Design-and-Compliance.md`, then `docs/Decision-Log.md` (approval record + open REG-D items).
- Build order/status: `docs/Development-Backlog-and-WBS.md` (M5 slice landed; M6 identity/KYC/privacy is next).
- Endpoint/class facts: `docs/generated/API-Endpoints.md`, `docs/generated/Code-Map.md`.
