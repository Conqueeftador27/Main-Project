# Philippine Lending Marketplace — Decision Log and Approval Record

**Version:** 1.0
**Date:** 2026-12-06
**Status:** APPROVED FOR M5 FOUNDATION — owner approval recorded below. Counsel/accountant items in §B–§E remain open and continue to gate the modules noted against them.
**How to use:** mark each item **Approved / Changed / Deferred** with date and initials. Business values (rates, fees, limits) are filled only from signed answers — until then the system uses clearly labeled SAMPLE data (prototypes) and config placeholders (production). Legal items need counsel; accounting items need the accountant.

## Approval record (design + plan gate — Planning §8)

| Item | Value |
|---|---|
| Decision-maker (owner) | Business Owner (in chat) |
| Date approved | 2026-12-06 — "Approve docs + start M5" |
| Documents + versions approved | Architecture v1.0 · Database-Design v1.0 · Development-Backlog-and-WBS v1.0 · Regulatory-Design-and-Compliance v1.0 · Project-Discovery-and-Requirements v1.0 · Decision-Log v1.0 |
| Counsel memos relied on | None yet. REG-D01 (entity structure), REG-D02/D03 (interest method/product terms), REG-D04 (cooling-off) and REG-D05 (consolidated circular texts) remain **open blockers** for the lender marketplace (M12), pricing production (M7), and any public launch. M5 foundation proceeds sandbox-only. |
| Effect | M5 backend foundation may start. A revision after signing needs re-approval of the changed part. Gated modules stay blocked until their counsel/accountant items are signed below. |

---

## A. Already decided by the owner (2026-12-06, from the prototype briefs)

| ID | Decision | Recorded effect |
|---|---|---|
| A-01 | Both borrower and lender sides; cash loans **and** electronics/gadgets/appliances installment products (catalog → delivered → own at end); item-loan funders designed for both individual and institutional | Mobile-Prototype-Brief §2; Discovery §3 |
| A-02 | Mobile-first prototype first; new separate project (`philippine-lending-marketplace/`); carry over prior stack/money rules/SEC-first stance as basis | Both prototypes built to this |
| A-03 | Palette changed to **red and gold** (Brief v1.1); admin portal approved as a separate desktop-first web demo with role switcher (Admin-Portal-Brief v1.0) | Visual system frozen for production unless re-decided |
| A-04 | SEC lending/financing company first; **cooperative deferred** to a later approved phase (carried from prior project D-01 revision) | Regulatory §2.1; Backlog M17 |
| A-05 | Team assumption: owner + AI solo builder, sequential (carried from prior project D-03 — **re-confirm**, it drives all estimates) | Backlog assignees |

## B. Decisions only the owner can make (business)

| ID | Decision | Options / recommendation | Needed by |
|---|---|---|---|
| D-01 | Brand & OLP name(s) | Supply legal/trade names + logo, or approve provisional. Note SEC MC 20: OLP name lock-in is **60 months** — treat as a multi-year commitment (REG-D11). | Before M2 sign-off |
| D-02 | Year-1 volume & budget | Borrowers/applications per day, lender/merchant counts, branches, hosting budget, recovery tolerance. Sizes hosting + load tests. | M2 |
| D-03 | Re-confirm build team | Owner + AI solo, or add staff? (Estimates assume solo.) | M1 review |
| D-04 | Shared `persons` identity record across entities (coop phase) | Prior project chose shared-minimal with sys­tem-enforced wall. Recommendation: adopt only with counsel basis + consent (REG-D07); SEC phase needs no sharing. | Coop phase gate |
| D-05 | Support languages & hours | English, Tagalog, or both; FCPAM ack/resolve timers are regulatory (2bd/30d) — staffing to meet them is an owner decision. | M15 |

## C. Lending policy values (owner + counsel/accountant — never assumed)

| ID | Decision | Needed by |
|---|---|---|
| D-06 | Per product: interest method (REG-D02), rate basis, amount/term ranges, fees, late charges, MC 14 coverage choices (REG-D03) — signed product sheets, counsel-checked | M7 (engine config) |
| D-07 | Early-settlement rebate formula + payment allocation order — accountant-confirmed with 2–3 worked examples used as engine oracle tests | M7 |
| D-08 | Grace period, max concurrent loans, refinancing/top-up/restructuring/write-off authority | M8/M15 |
| D-09 | Approval limits per role + co-approval threshold (CASA-style table) | M8 |
| D-10 | Eligibility documents per borrower type (salaried/self-employed/business; lender source-of-funds; merchant qualification) | M6 |
| D-11 | Collections practices: reminder timing/channels/templates, delinquency buckets, escalation — lawful and borrower-only by policy | M15 |
| D-12 | Complaint response resourcing to hit 2bd/30d FCPAM timers; support hours | M15 |

## D. Legal, privacy, accounting confirmations (counsel/accountant/DPO)

| ID | Decision (REG ref) | Needed by |
|---|---|---|
| D-13 | **REG-D01 Entity structure for the marketplace** — LC vs FC vs approved venue model; how individual lenders may lawfully participate/solicitation limits; item-financing powers | M2 memo — **gates M12 and lender production** |
| D-14 | **REG-D05** Verify official consolidated texts: SEC MC 20 s.2026, MC 18 s.2019 conduct rules, MC 5 s.2023 FCPA IRR, MC 14 s.2025; confirm capital tiers/transitions for a new entity | M2 |
| D-15 | **REG-D04** Cooling-off applicability per product; prepayment cost basis | M8 screens |
| D-16 | **REG-D06** Credit bureau (CIC) use y/n; accepted government IDs; liveness vendor vs manual; decline/appeal wording | M6 |
| D-17 | **REG-D07** Cooperative perimeter: savings/deposits in/out; membership & share-capital rules; patronage/interest-on-capital process; shared-person lawfulness | Coop gate (M17) |
| D-18 | **REG-D08** AML/CFT program: thresholds, screening vendor, STR/CTR channels, coop posture; MLRO appointment | M6 |
| D-19 | **REG-D09** Item legal form (chattel mortgage/conditional sale/lease), lawful default path, merchant contract terms | M11 |
| D-20 | **REG-D10** Privacy program: DPO appointment, NPC registration posture (Circ. 2022-04), retention periods per record class, hosting region/cross-border | M6 |
| D-21 | Accounting: internal GL vs feed to existing system (which?), chart of accounts, period close, tax treatment (withholding, documentary tax, receipt numbering) | M3/M9 |

## E. Technology & vendors (recommendation given; owner approval needed)

| ID | Decision | Recommendation | Needed by |
|---|---|---|---|
| D-22 | **Architecture** (prior D-18 lineage) | (a) One NestJS modular monolith + PostgreSQL (recommended) (b) microservices (c) buy off-the-shelf | M2 gate |
| D-23 | Payments & disbursement providers | Research eligibility/fees/limits/payout times on evidence; adapters so swapping is cheap; sandbox until contracts | M9 |
| D-24 | SMS/OTP, email, push, document storage, bureau/liveness vendors | Price + PH delivery reliability + data location/DPAs; no credentials in code | M5/M6 |
| D-25 | Hosting | Managed PostgreSQL + container hosting, pinned versions, tested backups; region confirmed with DPO | M5 |
| D-26 | E-signature/proof of acceptance | Generated agreement/disclosure + recorded in-app acceptance first; vendor e-sign only if counsel requires stronger proof | M8 |

## F. Standing rules (not reopened unless the owner says so)

Decimal server-side money · screenshot ≠ payment · posted records immutable (reversals only) · no contact-list harvesting ever · SAMPLE labeling until real values are signed · PHP, `DD MMM YYYY`, Asia/Manila, mobile-first, red/gold design system · entity isolation on every record.

## Decision history

| Date | Item | Effect |
|---|---|---|
| 2026-12-06 | A-01…A-05 | Prototype scope + palette + sequencing decided; both demos built |
| 2026-12-06 | Regulatory Design v1.0 issued (draft) | REG-01…10 controls + REG-D01…D11 gates defined |
| 2026-12-06 | Production doc set v1.0 issued (draft): Discovery, Architecture, Database, Backlog/WBS, this Log | Awaiting owner review + counsel memos; approval record intentionally blank |
| 2026-12-06 | Owner approved doc set v1.0 for M5 foundation (in chat: "Approve docs + start M5") | Approval record completed; counsel REG-D items remain open blockers for gated modules only |
| 2026-12-06 | Provider research memo issued (`Provider-Research.md`) | D-23 recommendation: PayMongo sandbox adapter now; GCash FDS production candidate after entity/CA — decision itself remains open for owner sign-off |
| 2026-12-06 | Simulated demo external inputs created (`docs/demo/External-Inputs-Demo.md` + local `apps/api/.env`) | Demo-only stand-ins for REG-D/D items so flows run locally; **not** approvals — all real gates in §B–§E remain open |
| 2026-12-08 | Owner approved `User-Access-Management-Proposal.md` v0.1 for all five phases (username or email login; prepare migrations while retaining the sandbox; per-entity cutover with `legacy` default; separate Senior Manager role) | Design gate passed. `User-Access-Management-WBS.md` v0.1 issued and awaiting owner acceptance; no implementation started |
| 2026-12-08 | Owner approved `User-Access-Management-WBS.md` v0.1 and confirmed A-05 (owner + AI builder, sequential) | Plan gate passed. M1 employee accounts and authentication hardening started; tests and migration artifacts to follow. |
| 2026-12-08 | M1 build complete: employee identity, username-or-email login, login history, lock/unlock, single-use reset, session revocation, IP/user-agent audit, Users screen, expand-only migration (not applied) | M1 submitted for sign-off with passing API suite (63 tests), clean typechecks/builds, and a browser check; no production database touched. |
| 2026-12-08 | M2–M4 demo build complete: configurable RBAC (module/action catalogue, role CRUD, permission matrix applied to backend enforcement), approval authority policies with overlap validation, ten SAMPLE demo accounts, draft-to-release workflow for cash loans and appliance/gadget financing with self-approval/stage/limit/reason/down-payment enforcement and audit, role dashboards, workflow and access screens, expand-only `20261209000000_rbac_workflow` migration (not applied) | M2–M4 submitted for sign-off: API suite 17 suites / 78 tests passing, clean typechecks and admin-web build, `prisma validate`/`generate` clean; no production database touched and all authority limits remain SAMPLE pending D-09. |
| 2026-12-08 | Interactive demo environment completed across all 14 portal modules: two sample entities with consistent cross-module records, populated dashboard (KPIs, chart series, activity, tasks, filters), KYC document workflow, loan accounts with schedules, payment receipts/reversals, collection follow-ups, complaints/privacy records, 21 reports, editable SAMPLE settings, KYC Officer account, and an authorized demo reset that preserves sessions | Demo documented in `docs/Demo-Environment.md` with five end-to-end scenarios. API suite now 18 suites / 87 tests passing; existing authentication, authorization, entity scoping and legacy modules preserved. |
