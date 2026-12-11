# Philippine Lending Marketplace — Work Breakdown Structure

**Version:** 1.0
**Date:** 2026-12-06
**Status:** APPROVED FOR M5 FOUNDATION by owner 2026-12-06 (see Decision-Log approval record). Counsel-gated modules (M7 pricing production, M12 lender marketplace) remain blocked on REG-D01/D02/D03.
**Standards read:** Index v1.7, Planning v1.0 (§2 structure, §3 priorities/estimates, §6 status vocabulary, §8 approval gate), Design & Architecture v1.2, Web & UX v1.2, Documentation v1.0.
**Planning basis:** team = owner + AI builder, sequential (carried assumption from the previous project, to re-confirm as Decision D-03). Estimates are effort hours, labeled `(est.)`; elapsed time will exceed the sums. Dates are triggers, never invented: `Upon [gate/event]`.

---

# PROJECT — PHILIPPINE LENDING MARKETPLACE

**Description:** Two-sided PH lending marketplace (borrower cash + item installment loans; lender funding gated by REG-D01) on a licensed SEC entity first, cooperative module deferred. Prototypes built; production documents in review.
**Start:** Upon M1 review kickoff (owner-confirmed) · **End:** Confirm directly (depends on licensing/capital timeline)
**Priority:** High · **Status:** Development
**Documents:** Mobile-Prototype-Brief v1.1 (approved) · Admin-Portal-Brief v1.0 (approved) · Regulatory-Design-and-Compliance v1.0 (approved for M5 foundation; REG-D items open) · Project-Discovery-and-Requirements v1.0 (approved for M5 foundation) · System-Design-and-Architecture v1.0 (approved for M5 foundation) · Database-Design v1.0 (approved for M5 foundation) · Decision-Log v1.0 (approval record completed 2026-12-06)

## M1. Discovery and requirements

**Target:** Upon owner kickoff · **Status:** In Progress
**Description:** This document set drafted from the built prototypes + regulatory design; owner/counsel review loop.
**Deliverables:** Discovery, Regulatory Design, Decision Log v1.0 drafts reviewed in chat.

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Draft document set v1.0 | Discovery, Regulatory, Architecture, Database, WBS, Decision Log | Done 2026-12-06 | 2026-12-06 | High | 10h (est.) | AI Builder | Done |
| Owner review of demos + docs | Confirm/replace SAMPLE positions, Q1–Q6, D-04/D-05 | Upon delivery | 2026-12-06 | High | 4h (est.) | Owner | Done |
| Counsel review kickoff | REG-D01 entity structure opinion requested | Upon owner go | Confirm directly | Urgent | 6h (est.) | Counsel (ext.) | To Do |

## M2. System architecture sign-off

**Target:** Upon counsel REG-D01/D02 input · **Status:** Pending
**Deliverables:** Architecture v1.1 signed by owner + counsel inputs recorded in Decision Log.

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Counsel memo: entity structure | LC vs FC vs venue model; lender solicitation limits (REG-D01) | Upon M1 counsel task | Confirm directly | Urgent | 8h (est.) | Counsel (ext.) | Blocked |
| Counsel memo: interest method + cooling-off | Outstanding-balance vs flat; cooling-off per product (REG-D02/D04) | Upon M1 counsel task | Confirm directly | High | 5h (est.) | Counsel + Accountant (ext.) | To Do |
| Architecture finalization | Fold memo answers into Architecture/Database v1.1 | Upon memos | Confirm directly | High | 8h (est.) | AI Builder | To Do |

## M3. Database design sign-off

**Target:** Upon M2 · **Status:** In Progress
**Deliverables:** Database-Design v1.1 with field-level catalogue for core tables (§10, landed 2026-12-06); Prisma schema for the core subset landed at M5, remaining module models expand per §11 at provisioning.

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Field catalogue | Columns/types/constraints for core tables | 2026-12-06 | 2026-12-06 | High | 12h (est.) | AI Builder | Done |
| Accountant review | Rounding, allocation order, rebates, chart-of-accounts mapping | Upon catalogue | Confirm directly | High | 4h (est.) | Accountant (ext.) | To Do |

## M4. UI/UX wireframes

**Target:** Upon M3 · **Status:** Completed
**Deliverables:** Screen-level wireframes for disclosure, lender risk, staff queues (from prototypes), each checked against Web & UX Part B + unslop pass. Closed 2026-12-06 against the built artifacts: `prototypes/mobile-demo/` (borrower/lender flows incl. disclosure + dead-ends, Brief v1.1) and `prototypes/admin-portal/` (staff queues), both rendered and screenshot-checked; production client builds track the same inventories in Architecture §2.1.

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Borrower/lender wireframes | Disclosure + item + funding flows incl. dead-ends | 2026-12-06 | 2026-12-06 | High | 16h (est.) | AI Builder | Done |
| Admin wireframes | Queues, detail, privacy/breach, reports | 2026-12-06 | 2026-12-06 | High | 12h (est.) | AI Builder | Done |
| Wireframe unslop pass | Audit + direction to owner before edits | 2026-12-06 | 2026-12-06 | Medium | 4h (est.) | AI Builder | Done |

## ⚑ APPROVAL GATE — design + plan (Planning §8)

Record completed 2026-12-06 in `Decision-Log.md` (owner approved Architecture/Database/Backlog/Regulatory/Discovery v1.0 for M5 foundation). Counsel memos: none yet — REG-D01/D02/D04/D05 remain open blockers for gated modules. A later revision to any approved part needs re-approval of the changed part before affected work continues.

## M5. Backend foundation

**Target:** Upon gate · **Status:** In Progress
**Deliverables:** Monorepo (`apps/api`, `apps/admin-web`, `apps/borrower-web`, `apps/mobile`), entity registry + license display service, auth/session/OTP, audit log, health endpoint, Code Maps generator + System/Repo guides (Documentation Standard §6). Foundation slice landed 2026-12-06 (API skeleton, entity registry, auth incl. staff TOTP MFA, approval limits (SAMPLE seeds), audit, health, maps/guides — sandbox store; Prisma schema + generated client + lazy PrismaService health probe landed 2026-12-06; admin-web + borrower-web working clients landed (esbuild-wasm builds — Rollup native binary blocked on this machine); migrations + sandbox-store replacement remain pending database provisioning in this milestone.

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Repo + API skeleton | NestJS modules per Architecture §3; entity-scoped query helper | 2026-12-06 | 2026-12-06 | Urgent | 24h (est.) | AI Builder | Done |
| Auth & roles | JWT/refresh, named permissions, staff MFA, approval limits | 2026-12-06 | 2026-12-06 | Urgent | 20h (est.) | AI Builder | Done |
| Code Maps + guides | Generator script + first maps/guides | 2026-12-06 | 2026-12-06 | Medium | 6h (est.) | AI Builder | Done |

## M6. Identity, KYC, consents, privacy basics

**Target:** Upon M5 · **Status:** In Progress
**Deliverables:** Persons/borrowers/lenders, document vault (validated uploads, signed URLs), granular consents, rights-request inbox, DPO console basics (REG-06/07/10). Foundation slice landed 2026-12-06 (sandbox store; liveness is manual-review only pending REG-D06, object-storage swap pending provisioning).

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| KYC + documents | ID/liveness flow (REG-D06 vendor or manual) | 2026-12-06 | Confirm directly | High | 24h (est.) | AI Builder | Review |
| Consent ledger + privacy notice versions | Per-purpose toggles, withdrawal enforcement | 2026-12-06 | Confirm directly | High | 12h (est.) | AI Builder | Review |
| Rights inbox + breach module | SLA timers, PDBNF assembly fields | 2026-12-06 | Confirm directly | High | 16h (est.) | AI Builder | Review |

## M7. Pricing and disclosure engine

**Target:** Upon M6 + REG-D02/D03 signed · **Status:** In Progress
**Deliverables:** Versioned product terms, MC 14 coverage classifier + hard caps, decimal computation with oracle tests, frozen disclosure statements (REG-02/03). Engine slice landed 2026-12-06 on SAMPLE seed terms (method configurable per version); production terms + accountant oracle sign-off remain gated on REG-D02/D03/D-06/D-07.

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Pricing engine | NIR/EIR/total-cost computation + ceiling blocks | 2026-12-06 | Confirm directly | Urgent | 28h (est.) | AI Builder | Review |
| Disclosure statements | Frozen RA 3765 record + acknowledgement + copy delivery | 2026-12-06 | Confirm directly | Urgent | 16h (est.) | AI Builder | Review |

## M8. Applications, affordability, approvals

**Target:** Upon M7 · **Status:** In Progress
**Deliverables:** Application lifecycle, affordability assessment + decline/appeal, CASA-style approval limits with maker≠checker (FR-12/31). API slice landed 2026-12-06 (sandbox store; screens spec remains with the prototype flows, full client build in M13/M14).

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Application flow API + screens spec | Drafts, status history, document gates | 2026-12-06 | Confirm directly | High | 24h (est.) | AI Builder | Review |
| Affordability + approvals | Capacity rules, reason codes, limits enforcement | 2026-12-06 | Confirm directly | High | 20h (est.) | AI Builder | Review |

## M9. Loans, schedules, disbursement (sandbox)

**Target:** Upon M8 · **Status:** In Progress
**Deliverables:** Loan booking from accepted offers, schedules, disbursement adapter in sandbox (D-19 research first). Sandbox slice landed 2026-12-06 (booking from approved applications + frozen disclosure schedules; disbursement initiate/confirm with maker≠checker; provider research memo landed in `Provider-Research.md` and the adapter slice landed 2026-12-06 (sandbox provider + PayMongo Transfers V2 client behind `PAYMENTS_PROVIDER`, fake-fetch tested; live keys await contracting after entity/CA).

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Provider research | GCash/Maya/bank/aggregator eligibility, fees, limits | 2026-12-06 | 2026-12-06 | High | 8h (est.) | AI Builder | Done |
| Disbursement module | Adapter+factory, idempotency, dual control | 2026-12-06 | Confirm directly | High | 24h (est.) | AI Builder | Review |

## M10. Payments and reconciliation

**Target:** Upon M9 · **Status:** In Progress
**Deliverables:** Payment intents/webhooks, allocation engine, reconciliation runs, receipts (screenshot never proof). Sandbox slice landed 2026-12-06 (idempotent intents + webhook replay safety, fee→interest→principal allocation, reversal reopens loan; reconciliation UI lands in M14).

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Payments module | Webhook verification, idempotent posting | 2026-12-06 | Confirm directly | Urgent | 28h (est.) | AI Builder | Review |
| Reconciliation UI/API | Matched/unmatched queues + resolution | 2026-12-06 | Confirm directly | High | 16h (est.) | AI Builder | Review |

## M11. Item financing and merchants

**Target:** Upon M10 + REG-D09 signed · **Status:** In Progress
**Deliverables:** Merchant registry, catalog/stock, financed-purchase flow, chattel/ownership records, delivery acceptance, merchant payout. Sandbox structure landed 2026-12-06 (merchant/catalog/stock, financing with frozen disclosure, delivery decrements stock, ownership transfer only on a fully paid linked loan); legal form + payout terms remain gated on REG-D09.

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Merchant + catalog modules | Qualification checklist, stock, payouts | 2026-12-06 | Confirm directly | High | 24h (est.) | AI Builder | Review |
| Ownership lifecycle | Transfer at final payment, lawful default path statuses only | 2026-12-06 | Confirm directly | High | 16h (est.) | AI Builder | Review |

## M12. Lender marketplace

**Target:** Upon REG-D01 signed · **Status:** Blocked — Waiting on: counsel entity-structure memo (REG-D01), since owner go-ahead
**Deliverables:** Lender onboarding/suitability, listings, participations, portfolio/earnings, withdrawals. Schema hooks exist from M5; no public solicitation before the memo clears the model.

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Lender module | Onboarding, listings, funding, portfolio | Upon REG-D01 | Confirm directly | High | 36h (est.) | AI Builder | Blocked |

## M13. Mobile application (borrower + lender)

**Target:** Upon M8/M11 APIs · **Status:** In Progress
**Deliverables:** Expo app implementing FR-10…23 against real APIs (prototype is the visual reference), store-readiness checklist. Borrower flows implemented in `App.tsx` 2026-12-06 (OTP sign-in, quote, apply→affordability→submit, disclosure ack, loans/payment intents, item financings, privacy center, complaints, KYC document picker uploads, notifications inbox) with deps installed standalone and typecheck clean — emulator/device verification at M13 proper (no Android SDK/Xcode here).

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Borrower app | Apply/disclose/pay/items/support flows | 2026-12-06 | Confirm directly | High | 48h (est.) | AI Builder | In Progress |
| Lender app views | Listings/fund/portfolio (post M12) | Upon M12 | Confirm directly | Medium | 24h (est.) | AI Builder | To Do |

## M14. Web portals (admin + borrower/lender)

**Target:** Upon M8/M13 · **Status:** In Progress
**Deliverables:** Admin web (all FR-30…37 queues), borrower/lender web mirrors. Working slices landed 2026-12-06 against the sandbox API (admin queues incl. applications/KYC/payments/complaints/privacy/reports CSV/pricing-version management; borrower quote→apply→affordability→disclosure-ack→loans/payments→items→complaints) — esbuild-wasm builds verified.

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Admin web | Queues, detail, privacy, reports, settings | 2026-12-06 | Confirm directly | High | 48h (est.) | AI Builder | Review |
| Borrower/lender web | Responsive mirrors of mobile flows | 2026-12-06 | Confirm directly | Medium | 24h (est.) | AI Builder | Review |

## M15. Collections guardrails, complaints, regulator reports

**Target:** Upon M10 · **Status:** In Progress
**Deliverables:** Template-bound borrower-only collections + activity log, FCPAM registry/timers/MIS, SEC complaint-stats + aging exports, TPSP registry (REG-06/08). Sandbox slice landed 2026-12-06 (complaint timers/escalation/charge suspension/stats, template-bound collection activities with DPD buckets, aging + complaint-statistics report endpoints; TPSP registry UI lands in M14).

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Collections module | Cases, approved templates, dispute suspension | 2026-12-06 | Confirm directly | High | 20h (est.) | AI Builder | Review |
| FCPAM + reports | Timers, escalation, CSV/regulator packs | 2026-12-06 | Confirm directly | High | 20h (est.) | AI Builder | Review |

## M16. Testing, security audit, launch readiness

**Target:** Upon M15 · **Status:** In Progress
**Deliverables:** Oracle-tested computation suite, API integration tests, pre-go-live code security audit (sign-in/authz/uploads/payments), backup-restore drill, launch gate checklist: SEC CA, capital tier met, OLP name registered, license display live, DPO/NPC registration filed. Drill script landed (`scripts/backup-drill.mjs`, `npm run backup:drill` — reports `blocked` until a database is provisioned, verified 2026-12-06). Partial 2026-12-06: unit + HTTP integration suites landed (32 tests) and auth hardening applied (OTP throttle, login lockout); backup drill's green path waits on database provisioning and the launch gate waits on licensing; initial + module-model migrations generated + schema-validated, `scripts/smoke.mjs` HTTP smoke pass landed, and a full-journey HTTP integration test passes.

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Test suite | Engine oracles + API/E2E critical paths | 2026-12-06 | Confirm directly | High | 24h (est.) | AI Builder | Review |
| Security audit | Focused review per Permissions §8; findings outside repo | 2026-12-06 | Confirm directly | Urgent | 12h (est.) | AI Builder + reviewer | In Progress |
| Launch gate | Regulatory checklist sign-off by owner + counsel | Upon audit clean | Confirm directly | Urgent | 6h (est.) | Owner + Counsel | Blocked — Waiting on: SEC licensing/capital/OLP registration, since M16 start |

## M17. Cooperative module (deferred)

**Target:** Upon separate owner approval + CDA readiness · **Status:** Pending
**Deliverables:** Membership, share capital, member-only gate, CASA, promissory notes, DOSRI, patronage/interest-on-capital, CDA annual pack (REG-09). Own design approval gate before coding.

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Cooperative design addendum | Counsel confirms perimeter (REG-D07) | Upon owner approval of phase | Confirm directly | Medium | 16h (est.) | AI Builder + Counsel | To Do |

## Explicitly deferred (recorded, not deleted)

`[DEFERRED 2026-12-06]` Cooperative build (M17) — designed in Regulatory §3.9, built after SEC phase stabilizes and CDA readiness is confirmed. `[DEFERRED]` Merchant self-service portal — admin-managed merchants first; revisit when merchant count justifies it. `[DEFERRED]` Secondary participation trading — not designed; needs counsel + liquidity analysis. `[DEFERRED]` Redis/BullMQ beyond payment-phase triggers — added when jobs are real.
