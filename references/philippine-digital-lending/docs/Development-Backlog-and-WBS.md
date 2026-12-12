# Philippine Digital Lending Platform — Development Backlog and WBS

**Version:** 1.2
**Date:** 2026-12-06
**Status:** Active plan — M1 done (decisions), M2/M3 documents-only finalized awaiting owner sign-off; coding approval gate still ahead (before M5)
**Changelog v1.2:** Plan freshness check vs Index v1.7 / Web & UX v1.2 (demo brief-first at M4); M2/M3 updated for confirmed corrections and documents-only M3 (Prisma/migrations deferred, test plan documented).
**Changelog v1.1:** Owner decisions applied: both entities launch together (M15 gate now needs both regulators' readiness); shared person record (M3/M6 updated); build team is owner + AI solo, sequential working (D-03).
**Approval:** Owner approved v1.0 with corrections 2026-12-06 (Decision-Log D-01/D-02/D-03). Approver: Business Owner. Date: 2026-12-06. Versions approved: v1.0 set; v1.1 corrections for confirmation at M2 gate.
**Documents:** Project-Discovery-and-Requirements v1.1 · System-Design-and-Architecture v1.2 ·
Database-Design v1.2 · Decision-Log v1.2
**Standards read:** Index v1.7, Planning v1.0, Design & Architecture v1.2, Coding v1.0,
Web & UX v1.2 (§7 demo/prototype briefs — plan freshness check 2026-12-06; only change vs. v1.5/v1.1 is the brief-first rule, applied at M4), Documentation v1.0, Permissions & Security v1.1, File Naming v1.0

Priority scale (fixed): **Low · Medium · High · Urgent** — judgment estimates are labeled `(est.)`.
Dates are `Confirm directly` until the owner confirms team and start date (no invented dates).
Assignees are role placeholders mapped to the decided team (D-03, 2026-12-06): **AI Builder 1 (solo, does all build roles sequentially) + Owner** for reviews, business values, and sign-offs. Estimates below are effort hours, not elapsed calendar time — with a solo builder, tasks run one after another, so elapsed time is longer than the effort sum. Accountant, counsel/DPO, and external auditor are engaged per their tasks, not staff.
Status vocabulary (fixed): Task — To Do / In Progress / Review / Done / Blocked ·
Milestone — Pending / In Progress / Completed / Overdue. Tasks are never deleted; scope changes are tagged.

---

# PROJECT — PHILIPPINE DIGITAL LENDING PLATFORM

**Description:** Multi-entity (SEC lending company + CDA cooperative) digital lending platform — mobile app, borrower web portal, admin dashboard, NestJS/PostgreSQL backend.
**Start:** Confirm directly (upon owner approval of this plan) · **End:** Confirm directly
**Priority:** High · **Status:** Requirements

## M1. Discovery and requirements (Phase 1)

**Target:** Confirm directly (trigger: documents issued 2026-12-06) | **Status:** In Progress
**Description:** Analyze the brief; identify missing requirements and regulatory/financial risks.
**Deliverables:** Discovery document; decision list for the owner.

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Project analysis | Full review of master prompt vs. standards; risk register R1–R11 | 2026-12-06 | 2026-12-06 | High (est.) | 6h (est.) | Architect 1 | Review |
| Owner decision session | Walk Decision-Log; record answers (business values, vendors, hosting) | 2026-12-06 | 2026-12-06 | Urgent (est.) | 2h (est.) | Owner + Architect 1 | Done |

Owner sign-off for M1: discussion held and corrections recorded. ☐

## M2. System architecture (owner Phase 2)

**Target:** Confirm directly (trigger: M1 decisions) | **Status:** In Progress
**Description:** Finalize modules, API style, hosting constraints, adapter interfaces; minute alternatives rejected.

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Architecture approval | Owner approved v1.0/v1.1 with corrections D-01..D-03 (2026-12-06) and confirmed corrections with no additions; v1.2 (module catalogue §12, endpoint inventory §13, config names §14) issued for sign-off | 2026-12-06 | 2026-12-06 | Urgent (est.) | 2h (est.) | Owner | Review |
| Hosting & vendor shortlist | Hosting region/budget (D-05/D-21); payment/SMS/email/storage candidates researched (eligibility, sandbox, fees) — needed by M5, documented as open in Architecture §15 | Confirm directly | Confirm directly | High (est.) | 8h (est.) | AI Builder 1 + Owner | To Do |

**Acceptance:** owner signs Architecture v1.2 at the M2 gate; hosting/vendor choices recorded before M5 (adapter interfaces keep M2/M3 vendor-neutral until then).
Owner sign-off: ☐

## M3. Database design (owner Phase 3)

**Target:** Confirm directly (trigger: M2 approval) | **Status:** In Progress
**Description:** Documents-only M3 per owner decision 2026-12-06: field-level design in Database-Design §8–§12 (core-table fields, indexes, status vocabularies, rounding proposal, migration sequence). No Prisma schema, migrations, or seeds in this step — they execute after M3 sign-off as the pre-M5 build step.

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Field-level schema document | Core tables §8; constraints/uniques §2/§8; indexes §9; vocabularies §10 (accountant confirms rounding §11 at gate) | 2026-12-06 | 2026-12-06 | Urgent (est.) | 16h (est.) | AI Builder 1 | Review |
| Prisma schema + migrations + seeds | `[DEFERRED]` by owner to after M3 sign-off (documents-only decision 2026-12-06): build per §12 sequence; labeled fake samples; no production data | Confirm directly | Confirm directly | High (est.) | 22h (est.) | AI Builder 1 | To Do |
| Cross-entity test plan | Test cases documented now (entity A user cannot read entity B rows; persons reachable only via own entity link); executable integration tests land with the deferred schema build (Database-Design §12) | 2026-12-06 | 2026-12-06 | Urgent (est.) | 4h (est.) | AI Builder 1 (test plan) | Review |

**Acceptance (documents-only M3):** owner signs Database-Design v1.2; deferred build acceptance remains: fresh database builds from migrations alone; cross-entity tests pass.
Owner sign-off: ☐

## M4. UI/UX wireframes (owner Phase 4)

**Target:** Confirm directly | **Status:** Pending
**Description:** Wireframe-level layouts per Architecture §2 for borrower mobile, borrower web, admin; design-system tokens (provisional palette until brand supplied). No build yet. **Brief-first rule (Web & UX v1.2 §7, added 2026-12-06):** before any demo/prototype is generated, write the one-page brief (platforms are already resolved by the master prompt — mobile app, borrower web, admin web are separate deliverables, so "app" ambiguity does not arise), show it to the owner, and wait for a yes in chat; reading it is not approval.

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Borrower flows | Register→KYC→apply→offer→pay→support wireframes incl. error/empty states | Confirm directly | Confirm directly | High (est.) | 12h (est.) | UI/UX Designer 1 | To Do |
| Admin flows | Queues (KYC, applications, approvals, disbursement, payments, collections), reports, settings | Confirm directly | Confirm directly | High (est.) | 12h (est.) | UI/UX Designer 1 | To Do |
| Brand inputs | Owner supplies (or approves provisional) colors/logos per entity | Confirm directly | Confirm directly | Medium (est.) | 1h (est.) | Owner | To Do |

**Acceptance:** every screen in Architecture §2.1 has a layout; owner signs the flows.
Owner sign-off: ☐

**➜ APPROVAL GATE: no application coding starts until M2+M3 design and this plan are approved by the named owner (date + versions recorded in headers).**

## M5. Backend foundation (owner Phase 5)

**Target:** Confirm directly (trigger: approval gate) | **Status:** Pending
**Description:** Monorepo, NestJS skeleton (module folders per Architecture §3, created now — not before), config/env, scoped DB helper, error pattern, OpenAPI, health check, Docker local stack, CI, System-Guide + generated Code Maps first cut.

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Repo & tooling | pnpm workspaces, lint/test, `.env.example`, Docker Compose (PostgreSQL; Redis later), CI | Confirm directly | Confirm directly | Urgent (est.) | 12h (est.) | Backend Dev 1 / DevOps 1 | To Do |
| Cross-cutting | Auth guards, RBAC permission guard, audit interceptor, entity-scope helper, pagination, storage/payment/SMS adapters (interfaces + sandbox stubs) | Confirm directly | Confirm directly | Urgent (est.) | 20h (est.) | Backend Dev 1 | To Do |
| Docs | `System-Guide.md`, code-map generator first run | Confirm directly | Confirm directly | Medium (est.) | 6h (est.) | Backend Dev 1 | To Do |

**Acceptance:** API boots locally and in CI; health endpoint proves DB connectivity; OpenAPI serves; a cross-entity request is denied and logged.
Owner sign-off: ☐

## M6. Authentication and borrower management (owner Phase 6)

**Description:** Registration, OTP, login/refresh rotation, staff MFA, password recovery; borrower profiles; KYC upload (content-validated, private storage) + manual verification queue; cooperative membership apply/verify; duplicate checks; privacy consents. **Prerequisite (D-02/D-14):** counsel-confirmed lawful basis + consent wording for the shared `persons` record must be received before cross-entity person linking is built; until then, linking stays disabled (per-entity fallback).

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Auth | Argon2id, OTP challenges, sessions, MFA (staff), rate limits | Confirm directly | Confirm directly | Urgent (est.) | 20h (est.) | Backend Dev 1 | To Do |
| Borrower + KYC | Profiles, employment/business, documents, verification workflow, membership | Confirm directly | Confirm directly | Urgent (est.) | 24h (est.) | Backend Dev 1 + QA 1 | To Do |
| UI (API-driven) | Minimal admin/KYC screens to prove flows; full polish in M13 | Confirm directly | Confirm directly | High (est.) | 16h (est.) | Frontend Dev 1 | To Do |

**Acceptance:** a sample borrower registers → OTP → profile → uploads ID → staff verifies; non-member cannot see/open cooperative products; all actions audited.
Owner sign-off: ☐

## M7. Loan product management (owner Phase 7)

**Description:** Product + version CRUD per entity, eligibility scope (public vs members-only), required documents, approval hierarchy config, fee schedules — values entered by owner, none hardcoded. Sample values labeled SAMPLE.

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Product admin API + UI | Versioning (immutable past versions), effective dating, audit | Confirm directly | Confirm directly | High (est.) | 16h (est.) | Backend Dev 1 + Frontend Dev 1 | To Do |

**Acceptance:** owner creates/edits a sample product version in admin; editing creates a new version; existing applications keep their frozen version.
Owner sign-off: ☐

## M8. Loan application and approval (owner Phase 8)

**Description:** Application submit/track; status machine per owner list with history (actor, reason); preliminary automated checks (configurable rules — owner-approved); credit assessment workbench; approval steps with limits enforced; separation of duties (creator ≠ approver).

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Application engine | Statuses: Draft, Submitted, Pending Verification, Under Evaluation, Additional Requirements, Recommended, For Approval, Approved, Offer Issued, Accepted, For Disbursement, Disbursed, Rejected, Withdrawn, Expired | Confirm directly | Confirm directly | Urgent (est.) | 24h (est.) | Backend Dev 1 | To Do |
| Credit & approvals | Assessment record, limits, co-approval, queues | Confirm directly | Confirm directly | Urgent (est.) | 20h (est.) | Backend Dev 1 + QA 1 | To Do |

**Acceptance:** end-to-end sample application reaches Approved→Offer Issued; system blocks self-approval and over-limit approval; every transition shows who/when/why.
Owner sign-off: ☐

## M9. Loan computation engine (owner Phase 9)

**Description:** Decimal-only engine: flat and diminishing; weekly/semi-monthly/monthly; fees; late charges per approved rule; partial/advance allocation; early-settlement quotes; restructuring schedules. Accountant-reviewed formulas doc. Independent test oracle (hand-checked cases).

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Engine + tests | `decimal.js`; schedule generation; rounding rule; golden-case tests signed by accountant | Confirm directly | Confirm directly | Urgent (est.) | 28h (est.) | Backend Dev 1 + Accountant (review) | To Do |
| Calculator API | Preview endpoint (labeled estimate); binding computation at booking | Confirm directly | Confirm directly | High (est.) | 8h (est.) | Backend Dev 1 | To Do |

**Acceptance:** agreed hand-worked examples (flat, diminishing, weekly, partial payment, early settlement) match to the centavo; changing product terms never alters booked loans.
Owner sign-off: ☐

## M10. Disbursement and payment (owner Phase 10)

**Description:** Agreement generation + borrower acceptance record; disbursement queue via chosen provider(s) in sandbox; payment initiation, verified webhooks, idempotency, manual verification queue, allocation, receipts, refunds/reversals; Redis/BullMQ introduced here for retries/reminders.

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Disbursement | Authorized release only; provider confirmation; failure stays retryable | Confirm directly | Confirm directly | Urgent (est.) | 18h (est.) | Backend Dev 1 | To Do |
| Payments | Adapters (chosen providers), webhook signatures, dedupe, reconciliation views | Confirm directly | Confirm directly | Urgent (est.) | 24h (est.) | Backend Dev 1 + QA 1 | To Do |
| Jobs (Redis) | Reminder/retry queues, schedule-overdue flagging | Confirm directly | Confirm directly | High (est.) | 10h (est.) | Backend Dev 1 | To Do |

**Acceptance:** sandbox disbursement + payment round-trip posts balanced journals; duplicate webhook replay changes nothing; screenshot alone never marks paid.
Owner sign-off: ☐

## M11. Collections and accounting (owner Phase 11)

**Description:** Delinquency buckets/worklists, lawful activity logging, cashier branch collections + end-of-day; journal posting for all money events, period close, chart-of-accounts/mapping per accountant; financial reports (portfolio, collections, income) exportable.

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Collections + cashier | Cases, activities, DPD buckets (owner-confirmed), branch cash | Confirm directly | Confirm directly | High (est.) | 20h (est.) | Backend Dev 1 + Frontend Dev 1 | To Do |
| Accounting | Journals, periods, reversals, GL integration or internal GL per decision, reports | Confirm directly | Confirm directly | Urgent (est.) | 24h (est.) | Backend Dev 1 + Accountant (review) | To Do |

**Acceptance:** accountant reconciles a sample month end-to-end (disbursements, payments, fees, journals) and signs; closed period rejects postings.
Owner sign-off: ☐

## M12. Mobile application (owner Phase 12)

**Description:** Expo borrower app implementing Architecture §2.1 borrower screens against the same API; push notifications (provider decision); store-ready builds. Unslop pass after first working version and again before delivery.

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Borrower app | Auth, KYC, products, apply, offer, loans, pay, support @360px first | Confirm directly | Confirm directly | High (est.) | 40h (est.) | Mobile Dev 1 | To Do |
| Store prep | Play/App Store financial-services declarations, screenshots, privacy policy URL | Confirm directly | Confirm directly | Medium (est.) | 8h (est.) | Mobile Dev 1 + Owner | To Do |

**Acceptance:** sample borrower completes full journey on a real mid-range Android device; no horizontal scroll; 44px+ targets.
Owner sign-off: ☐

## M13. Admin and borrower web portals (owner Phase 13)

**Description:** Full admin dashboard (25 modules, sequenced: queues/MVP ops first, reports/settings/compliance completed here) and borrower web portal mirroring mobile tasks. Second unslop pass before delivery; maps/guides updated in the same sessions (Documentation Standard).

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Admin dashboard | All §6 modules of master prompt; entity-scoped; desktop-first, phone-usable | Confirm directly | Confirm directly | High (est.) | 48h (est.) | AI Builder 1 (solo, sequential) | To Do |
| Borrower web | Same borrower tasks as mobile; responsive | Confirm directly | Confirm directly | Medium (est.) | 24h (est.) | Frontend Dev 1 | To Do |
| Executive reporting | Per-entity dashboards/reports; never blended across entities | Confirm directly | Confirm directly | High (est.) | 12h (est.) | Frontend Dev 1 + Backend Dev 1 | To Do |

**Acceptance:** each staff role can complete its §2.1 screens at 360px, 768px, desktop; cross-entity navigation impossible; unslop report delivered.
Owner sign-off: ☐

## M14. Testing and security (owner Phase 14)

**Description:** Unit/integration/e2e suites; computation golden tests; payment/webhook replay tests; pre-launch code audit (sign-in, authorization, uploads, payments) on secrets-free copy, results outside repo; backup-restore drill; dependency audit gate; load smoke test at owner-confirmed volume.

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Test hardening | Coverage on money/auth/entity-isolation paths; fix-all | Confirm directly | Confirm directly | Urgent (est.) | 20h (est.) | QA 1 + Backend Dev 1 | To Do |
| Security review | Focused audit per Permissions & Security §8; remediation + re-check | Confirm directly | Confirm directly | Urgent (est.) | 12h (est.) | Auditor (external/approved) | To Do |
| Restore drill | Backup → fresh restore → verify balances/hash totals | Confirm directly | Confirm directly | Urgent (est.) | 4h (est.) | DevOps 1 | To Do |

**Acceptance:** audit findings closed or formally risk-accepted by owner in writing; restore drill passed; no known high/critical dependency vulnerabilities.
Owner sign-off: ☐

## M15. Deployment and production launch (owner Phase 15)

**Description:** Production hosting per decision; legal/compliance review sign-off (counsel) — launch is blocked without it; data-privacy registration/notices as counsel advises; gradual rollout (one entity/branch first per owner decision); handover of domain/hosting/repo/provider accounts to owner accounts + access register.

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| Production setup | Pinned deploys from CI, secrets via env, backups, monitoring/alerts, error pages | Confirm directly | Confirm directly | Urgent (est.) | 16h (est.) | DevOps 1 | To Do |
| Legal gate | Counsel confirms **both** SEC (lending company) and CDA (cooperative) readiness plus NPC duties — owner decision D-01 launches both together, so neither entity goes live until both gates pass; owner go/no-go recorded | Confirm directly | Confirm directly | Urgent (est.) | Confirm directly | Owner + Counsel | To Do |
| Handover | Accounts transferred; access register; training for staff roles | Confirm directly | Confirm directly | High (est.) | 8h (est.) | DevOps 1 + Owner | To Do |

**Acceptance:** counsel sign-off on file; first live transactions reconciled; owner holds all accounts.
Project status on completion: owner's call (ask — do not infer).

---

## Explicitly deferred (recorded, not deleted)

- `[DEFERRED]` Credit-bureau integration and automated scoring — pending vendor/legal decisions (M8+ change request).
- `[DEFERRED]` E-signature vendor selection — agreement generation (M10) starts with system-generated document + recorded acceptance; vendor later by change request.
- `[DEFERRED]` Migration of existing books/borrowers — no source system identified yet; becomes its own milestone with reconciliation acceptance criteria if requested.
- `[DEFERRED]` Redis before M10, Postgres row-level security before production data, malware scanning before public launch — triggers stated in Architecture §3/§8.
