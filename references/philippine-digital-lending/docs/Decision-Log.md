# Philippine Digital Lending Platform — Decision Log and Approval Record

**Version:** 1.3
**Date:** 2026-12-06
**Status:** D-01 revised by owner 2026-12-06 (SEC lending company first; cooperative deferred) via approved Mobile-Prototype-Brief v1.0; other v1.2 documents remain current until their v1.3 reissue before production coding (M5)
**Changelog v1.3:** Change request recorded: owner reversed D-01 to SEC-first and approved a mobile prototype demo first (Mobile-Prototype-Brief v1.0). Cooperative phase deferred; initial launch gate needs SEC readiness only. Production docs reissue as v1.3 before M5.
**Changelog v1.2:** Owner confirmed the three corrections with no additions and chose documents-only M3 (Prisma/migrations deferred); Architecture and Database-Design finalized as v1.2 for sign-off.
**Changelog v1.1:** Owner approved Phase 1 with corrections: launch both entities together (D-01), one shared person record (D-02), solo owner + AI build team (D-03).

> How to use this file: each decision shows the options in plain language,
> my recommendation and why, and which phase needs the answer. Please mark
> **Approved / Changed / Deferred** per item (with date and initials). Business
> values (rates, fees, limits, eligibility) will be filled in only from your
> signed answers — until then the system uses clearly labeled SAMPLE data.
> Legal/compliance items need counsel; accounting items need the accountant.

## Approval record (approval gate — Planning & Design standards)

| Item | Value |
|---|---|
| Decision-maker (owner) | Business Owner / Product Owner (you) |
| Date approved | 2026-12-06 ("Approve with corrections") |
| Documents + versions approved | Discovery v1.0 · Architecture v1.0 · Database-Design v1.0 · Backlog/WBS v1.0 · Decision-Log v1.0 — approved as a basis to finalize design (M2/M3); corrections D-01/D-02/D-03 (v1.1) confirmed by owner 2026-12-06 with no additions |
| Scope/price effect of approval | M2/M3 documents-only finalization proceeded (Architecture v1.2, Database-Design v1.2 — owner sign-off pending at M2/M3 gate). No code, Prisma schema, or migrations until that sign-off; coding (M5) only after the design + plan approval gate (see Backlog, before M5) |

A revision after signing needs re-approval of the changed part. Changes mid-build
are change requests: documents updated first, then work continues.

---

## A. Decisions only you can make (business)

| ID | Decision | Options | Recommendation | Needed by |
|---|---|---|---|---|
| D-01 | Which entity launches first? | (a) Lending company first (b) Cooperative first (c) Both together | **REVISED 2026-12-06 by owner: (a) SEC lending company first** — supersedes the same-day (c) decision below; cooperative deferred to a later approved phase. Impact: initial launch gate needs SEC readiness (D-13 SEC scope first; CDA readiness only when the cooperative phase is approved); M15 single-regulator gate for slice 1. **Superseded text:** DECIDED 2026-12-06: (c) Both together — over the (a) recommendation; go-live waited for both SEC and CDA rules. Recorded in Mobile-Prototype-Brief v1.0 §3, approved 2026-12-06 | M2 (recorded, revised) |
| D-02 | Same person in both businesses | (a) Separate borrower record per entity (b) One shared person record with per-entity accounts | **DECIDED 2026-12-06 by owner: (b) One shared person record** — over the (a) recommendation. Adopted design: minimal `persons` identity record shared; employment, income, KYC docs, loans, ledgers stay strictly per entity; a person's record is visible to staff **only through** their own entity's borrower link; cross-entity loan visibility defaults to **none**. Requires counsel-confirmed legal basis + borrower consent (D-14) before M6 builds it. Benefit: one login identity, no duplicate registration, duplicate-fraud detection across entities | M3 (recorded), counsel check by M6 |
| D-03 | Team available to build this | How many developers/designers/QA? | **DECIDED 2026-12-06 by owner: just the owner + AI for now (solo builder).** Plan updated: role placeholders map to AI Builder (sequential) + Owner review/sign-off; estimates are effort hours — elapsed time stretches because work is one-at-a-time. Accountant/counsel engaged per task, not staff | M1 (recorded) |
| D-04 | Brand names & look per entity | Supply legal/trade names + logos/colors, or approve the provisional neutral palette in Architecture §2.3 | Must look legally distinct; decide before M4 wireframes and app-store listings. | M4 |
| D-05 | Year-1 volume & budget | Expected borrowers/applications per day, branches, monthly hosting budget, recovery tolerance (acceptable data loss/downtime) | Sizes hosting and the load test. Even rough numbers help; exactness not required now. | M2 |

## B. Lending policy values (you + counsel/accountant — never assumed)

| ID | Decision | What I need from you | Needed by |
|---|---|---|---|
| D-06 | Per product: interest method (flat/diminishing), rate basis, amount/term ranges, frequency, fees, late charges y/n | A signed product sheet per product, checked by counsel for what each entity may charge | M7 (sample data until then) |
| D-07 | Early-settlement rebate method + payment allocation order (fees→interest→principal, or oldest installment first) | Accountant-confirmed formulas with 2–3 worked examples I will test the engine against | M9 |
| D-08 | Grace period, max concurrent loans, refinancing/top-up/restructuring/write-off rules & authority | Written policy | M8/M11 |
| D-09 | Approval limits per role + co-approval threshold | Amount table by role | M8 |
| D-10 | Eligibility documents per borrower type (salaried/self-employed/business/member), incl. coop membership + share capital rules | Document checklist per type; counsel confirms coop member-only lending setup | M6 |
| D-11 | Collections practices: reminder timing/channels, delinquency buckets, escalation steps | Policy that keeps reminders lawful and humane; no contact/employer shaming | M11 |
| D-12 | Complaint response times, support hours, languages (English/Tagalog/both) | Service standards | M6/M13 |

## C. Legal, privacy, accounting confirmations (counsel/accountant/DPO)

| ID | Decision | Advice needed |
|---|---|---|
| D-13 | Confirm current SEC (lending co.), CDA (cooperative), RA 11765, RA 3765 disclosure, and online-lending requirements | **Both entities launch together (D-01), so counsel must cover both regulators.** Written counsel memo before M15; early advice before M8 shapes workflows; timetable starts at M2, not M14 |
| D-14 | Relationship between the two entities; shared person record legality (D-02) | **Now on the critical path:** counsel + privacy notice/consent design confirming the lawful basis for one shared `persons` identity record with all financial data kept per entity. M6 must not build cross-entity person linking until this is answered; fallback is separate records per entity (Database-Design §4.6) |
| D-15 | Privacy program: DPO appointment, privacy notices, consent scopes, breach response owner, record-retention periods per record type | DPO/counsel; retention values feed scheduled jobs in M11/M14 |
| D-16 | Accounting: internal ledger vs feed to existing system (which?), chart of accounts, period-close and tax treatment (withholding, documentary tax, receipt numbering) | Accountant owns; system stores mapping either way |
| D-17 | Credit bureau (CIC/accredited) use y/n; accepted government IDs; selfie/liveness vendor vs manual verification | Cost, consent wording, decline/appeal handling |

## D. Technology & vendors (my recommendation given; your approval needed)

| ID | Decision | Options | Recommendation | Needed by |
|---|---|---|---|---|
| D-18 | Overall architecture | (a) One backend, clear modules (recommended) (b) Many separate services (c) Buy an off-the-shelf lending system | **(a)** — cheapest to run and fix, keeps the two entities' books exact; (b) pays off only at large scale; (c) only if a product is shown to fit both entities' rules — none assumed | M2 gate |
| D-19 | Payments & disbursement providers | Direct GCash/Maya contracts vs aggregator (e.g., licensed payment gateway) | Research eligibility/fees/limits/payout times first, decide on evidence; build adapters so swapping is cheap. Sandbox until contracts exist | M10 |
| D-20 | SMS (OTP/reminders), email, push, document storage | Vendor per service | Choose on price + PH delivery reliability + data location; no credentials in code, sandbox keys in staging only | M5/M6 |
| D-21 | Hosting | Cloud region/provider + budget (D-05) | Managed PostgreSQL + container hosting; pinned versions; tested backups. Region decision affects where personal data sits — confirm with DPO | M5 |
| D-22 | E-signature | System-generated agreement + recorded in-app acceptance vs vendor e-sign | Start with generated document + recorded acceptance (M10); add vendor later only if counsel requires stronger proof | M10 |

## E. Already decided by the master prompt (not reopened unless you say so)

- Stack: NestJS/TypeScript/PostgreSQL/Prisma; React+Vite web; React Native+Expo mobile; modular monolith first; Redis when jobs are real.
- Money: decimal arithmetic, server-side truth, immutable postings, screenshot ≠ payment, no contact-list harvesting.
- Currency PHP, dates DD MMM YYYY, Asia/Manila, mobile-first, simple borrower language.

---

## Decision history

| Date | ID | Decision | Decided by | Effect on documents |
|---|---|---|---|---|
| 2026-12-06 | — | Phase 1 issued for owner review; no coding started | Architect (per master prompt §18) | All v1.0 drafts |
| 2026-12-06 | — | Phase 1 approved **with corrections** as basis to finalize design (M2/M3); coding gate remains before M5 | Business Owner | All documents reissued as v1.1 |
| 2026-12-06 | D-01 | Launch **both entities together** (over recommendation a) | Business Owner | Discovery §3.1/§4.1, Backlog M15 gate, D-13 scope |
| 2026-12-06 | D-02 | **One shared person record** with per-entity borrower accounts (over recommendation a); safeguards in Database-Design §4; counsel precondition D-14 before M6 | Business Owner | Database-Design §2.2/§4/§6, Architecture §5.1 |
| 2026-12-06 | D-03 | Build team = **owner + AI solo**; plan sequenced accordingly | Business Owner | Backlog header + assignees |
| 2026-12-06 | — | Owner confirmed corrections are D-01/D-02/D-03 with no additions; approved proceeding to M2/M3 **documents only** (no Prisma schema/migrations yet) | Business Owner | Architecture v1.2 (§12–§15), Database-Design v1.2 (§8–§12), Backlog M2/M3 statuses |
| 2026-12-06 | — | Plan freshness check vs Index v1.7 / Web & UX v1.2 §7: demo/prototype brief-first rule added to M4; no conflict with M2/M3 documents-only work | Architect | Backlog standards-read line + M4 description |
| 2026-12-06 | D-01 (revised) | **SEC lending company first**; cooperative deferred. Mobile prototype demo first (phone-framed, simulated) | Business Owner (in chat: “Approved brief v1.0”) | Decision-Log v1.3; Mobile-Prototype-Brief v1.0 §3/§10; remaining docs reissue as v1.3 before M5 production coding |

