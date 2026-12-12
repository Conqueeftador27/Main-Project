# Philippine Lending Marketplace (working name)

A two-sided digital lending marketplace for the Philippine market:

- **Borrowers** apply for **cash loans** and **item installment loans** — electronics,
  gadgets, and appliances picked from a catalog, delivered, owned after the term ends.
- **Lenders** — individual and institutional — register and **fund loans** from listings
  (cash loan requests and item funding opportunities) and earn on repayments.

**Status: 2026-12-06 — owner approved the v1.0 document set for the M5 foundation
(Decision-Log approval record completed; counsel REG-D items remain open blockers for
gated modules). M5 foundation slice landed: NestJS API skeleton (`apps/api`) with entity
registry/license display, auth/OTP/sessions, audit log, health endpoint, and generated
Code Maps — sandbox in-memory store, tests passing.** Scope was expanded from the
previous project per owner decisions recorded in the brief §2. This project does not
modify the existing folders.

## Documents

| Document | Holds |
|---|---|
| `docs/Mobile-Prototype-Brief.md` | The demo brief (v1.0, approved 2026-12-06) — scope, flows, screens, sample-data plan, open questions, approval record. |
| `docs/Regulatory-Design-and-Compliance.md` | Regulatory design v1.0 (draft) — legal register for RA 9474, RA 9520, RA 10173, RA 11765, RA 3765, SEC MC 14 s.2025 + MC 20 s.2026, CDA MC 2024-07 + MC 2026-02, NPC requirements and OLP rules; compliance modules, access matrix, counsel decisions REG-D01…D11, phased gates. Not legal advice; counsel approval required. |
| `docs/Admin-Portal-Brief.md` | Admin portal brief v1.0 (approved 2026-12-06) — staff web demo scope, queues, role switcher, sample-data plan. |
| `docs/Provider-Research.md` | Provider research v1.0 (2026-12-06) — GCash FDS (₱5), PayMongo (₱10 payouts, InstaPay ₱50k cap), Maya, Dragonpay: fees, limits, prefunding, sandbox paths, rail-routing + fee-disclosure implications; contracting waits for entity/CA. |
| `docs/demo/External-Inputs-Demo.md` | **Demo-only simulated external inputs** — invented counsel/product/DPO/provider stand-ins (clearly labeled, not real approvals) wired via the gitignored local `apps/api/.env` so flows run end-to-end locally. |
| `docs/Launch-Readiness-Checklist.md` | Launch gates checklist — licensing/OLP, people, pricing legality, provider contracting, data provisioning, client verification, security/privacy, sign-offs; every item open until evidenced. |
| `docs/Project-Discovery-and-Requirements.md` | Discovery v1.0 (draft) — actors, products, FR-01…52 functional/non-functional requirements, risks, out-of-scope. |
| `docs/System-Design-and-Architecture.md` | Architecture v1.0 (draft) — screen inventory per role, flows with dead-ends, red/gold design system, modular-monolith stack, API/frontend/security/deployment outlines, phase summary. |
| `docs/Database-Design.md` | Database design v1.0 (draft, documents-only) — entity-isolation rules, table groups incl. licensing/OLP, disclosure, marketplace, privacy/breach/complaints and deferred coop tables; status vocabularies; rounding proposal. |
| `docs/Development-Backlog-and-WBS.md` | WBS v1.0 (draft) — milestones M1–M17 with tasks, priorities, estimates, gates; M12 lender module blocked on REG-D01; M17 cooperative deferred. |
| `docs/Decision-Log.md` | Decision log v1.0 — owner decisions A-01…A-05 recorded; open decisions D-01…D-26 with owners/gates; **approval record completed 2026-12-06** for the M5 foundation (counsel REG-D items remain open blockers). |
| `docs/System-Guide.md` | Hand-written system guide (read first in a new session) — layout, run commands, conventions, generated-map pointers and counts. |
| `docs/Integration-Report.md` | Connected borrower/admin demo integration report — shared data service, data model, browser test evidence, acceptance checklist. |
| `docs/generated/` | Generated Code Maps (`API-Endpoints.md`, `Code-Map.md`) — never hand-edit; re-run `npm run maps`. |

## Demo (built 2026-12-06 · connected 2026-12-08)

**Connected demo:** the mobile borrower prototype and the admin portal now share one
persistent demo data source (`prototypes/shared/demo-store.js` — localStorage + cross-tab
synchronization). Actions in one interface appear in the other. Run:

```powershell
npm run demo:dev   # http://127.0.0.1:8080
#   Unified:  http://127.0.0.1:8080/prototypes/demo/
#   Borrower: http://127.0.0.1:8080/prototypes/mobile-demo/
#   Admin:    http://127.0.0.1:8080/prototypes/admin-portal/
npm run demo:test  # headless shared-store integration tests
```

Both pages must run under the same origin for cross-tab sync; opening the HTML files
directly works for a single tab but is browser-dependent for storage events.
See `docs/Integration-Report.md` for the data model, test evidence and acceptance checklist.

No build step. The dev server is a tiny static file server; opening the HTML files directly
also works for a single tab.

- **Borrower:** register → OTP `123456` → profile → cash loan calculator → apply →
  track admin decision → accept offer → pay (simulated) → receipt/history; item catalog →
  installment application → delivery tracking → ownership at full payment.
- **Admin portal:** `prototypes/admin-portal/` — Dashboard, Borrowers, Loan applications,
  Installment applications, Payments, Cash loan products, Item products, Notifications,
  Audit log, and More (reports/CSV, complaints, privacy, entity, pricing). Search, filters,
  detail views and status actions on every queue.
- Dead-ends are intentional and labeled: wrong OTP (locks after 3), out-of-stock item,
  deactivated product, duplicate application, suspended account.
- All pricing is SAMPLE and labeled on screen. No real data, no money movement, no payment
  gateway. Payments stay pending until an admin verifies them in the demo.
- Design: **red and gold** palette (deep red anchor, gold accent, warm ivory) per
  Brief v1.1; unslop heavy pass applied (direction shown to owner first, owner chose
  heavy). Credit: unslop by Damir Sokolovsky, CC BY 4.0.

## Carry-over basis (read-only references)

- `references/philippine-digital-lending/docs/` — the previous project's design documents:
  stack (NestJS + React + PostgreSQL + Prisma; Expo mobile), money rules, SEC-first
  stance, design system (Architecture §2.3). Reused as the basis where still valid;
  never edited by this project.
- `references/lending-app/` — older generic prototype (Northbridge). Lessons only; untouched.

## Structure

```
prototypes/mobile-demo/   Phone-framed borrower demo (connected to shared data)
prototypes/admin-portal/  Desktop-first staff portal demo (connected to shared data)
prototypes/shared/        Shared demo data service (localStorage + cross-tab sync)
docs/         Briefs + regulatory design + production doc set v1.0 (drafts, above)
references/   Read-only copies of prior projects (philippine-digital-lending, lending-app) cited by docs/
apps/         Production apps (only after the design + plan approval gate)
```

## Rules that do not change (carried over)

- No invented interest rates, fees, limits, or eligibility rules. Sample data is always
  labeled SAMPLE until the owner (and counsel/accountant where required) approves real
  values.
- Money is calculated with decimal arithmetic on the server — never floating-point,
  never only in the phone/browser. A payment screenshot is never proof of payment.
  Posted financial records are never edited; corrections go through reversals/adjustments.
- No secrets in this repository. Configuration lives in environment variables only.
- No contact-list harvesting — never.
- A prototype is not the production system: no real personal or financial data,
  no real money movement.

## Next steps

1. Finish M5: PostgreSQL/Prisma wiring (schema + generated client + initial migration SQL
   + lazy `PrismaService` health probe landed; applying migrations + replacing the sandbox
   store wait on provisioning —
   **blocked in this dev environment: no PostgreSQL/Docker/`DATABASE_URL` available,
   checked 2026-12-06**) and the mobile emulator run (deps installed + typecheck clean;
   no Android SDK/Xcode here). Staff TOTP MFA, approval-limit checks (SAMPLE seeds), and
   working admin/borrower web clients already landed 2026-12-06 — run them with
   `npm run admin:dev` (:5173) and `npm run borrower:dev` (:5174) alongside the API.
2. Owner answers Decision-Log D-01…D-05 (brand/OLP name, volumes/budget, team);
   Philippines counsel answers REG-D01…D11 (entity structure first) — these gate M7
   pricing production and M12 lender marketplace.
3. M6 foundation slice landed 2026-12-06 (persons/accounts, KYC document vault with
   magic-byte validation + signed URLs, consent ledger, privacy requests, breach clock).
   M7 pricing/disclosure engine slice also landed 2026-12-06 on SAMPLE terms: Decimal
   computation (outstanding-balance default, flat configurable), bisection-solved EIR,
   SEC MC 14 hard caps at quote + disclosure creation, frozen hashed disclosures.
   M8 applications slice landed 2026-12-06 (draft → affordability → submit/freeze
   disclosure → offer → maker≠checker approval with limits/co-approval, decline +
   appeal). M9 loans/disbursement, M10 payments (idempotent webhooks, allocation,
   reversal), M11 item financing/merchants, and M15 complaints/collections/reports
   sandbox slices also landed 2026-12-06 — 35 tests passing, 93 endpoints, PayMongo-shaped
   disbursement adapter behind `PAYMENTS_PROVIDER` (sandbox default). M14 web
   clients expanded 2026-12-06 (admin queues + borrower quote/apply/pay/items/complaints
   against the API; both esbuild-wasm builds verified) and M13 mobile scaffold files
   landed (Expo deps not installed on this machine).
   M16 partial landed 2026-12-06 (HTTP integration suite + auth hardening: OTP throttle,
   login lockout — 46 tests passing incl. a full-journey HTTP integration test; launch
   gate itself remains blocked on licensing).
   Production terms remain gated on REG-D02/D03 + accountant oracles; lender
   marketplace (M12) on REG-D01; cooperative (M17) on its own gate. Remaining builds:
   M13 mobile, M14 full web portals, M16 launch readiness (blocked on licensing).
   Run `npm run maps` after API changes; see `docs/System-Guide.md`.