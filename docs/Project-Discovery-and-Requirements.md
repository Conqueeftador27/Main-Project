# Philippine Lending Marketplace — Project Discovery and Requirements

**Version:** 1.0
**Date:** 2026-12-06
**Status:** DRAFT for owner + counsel review — not approved, no production coding until the design + plan approval gate (see Decision-Log).
**Basis:** owner decisions recorded in `Mobile-Prototype-Brief.md` §2 (2026-12-06); the two built prototypes (`prototypes/mobile-demo/`, `prototypes/admin-portal/`); `Regulatory-Design-and-Compliance.md` (REG-01…10, REG-D01…D11); carry-over analysis from `../references/philippine-digital-lending/docs/` (ported and adapted, not copied).
**Standards read:** Index v1.7, Planning v1.0, Design & Architecture v1.2, Web & UX v1.2, Documentation v1.0, Permissions & Security v1.1, File Naming v1.0.

---

## 1. What we are building (one paragraph)

A two-sided digital lending marketplace for the Philippine market on one shared technology platform: **borrowers** apply for cash loans and for electronics/gadgets/appliances on item installment plans (catalog item delivered, fixed installments, ownership at the end of term); **lenders** — individuals and institutions, subject to the counsel structure decision REG-D01 — fund listings. A licensed SEC entity is the counterparty of record for every loan; a CDA cooperative module is designed but deferred. The built prototypes are simulated and SAMPLE-labeled; this document set turns them into a production design.

## 2. Actors and roles

| Actor | What they do | Primary device |
|---|---|---|
| Borrower | Applies, accepts offers, pays, tracks items/loans, complains, exercises privacy rights | Mobile app first; borrower web second |
| Lender (individual/institutional) | Browses listings, funds, tracks portfolio/earnings, withdraws | Mobile app + web |
| Merchant (item supplier) | Lists/supplies catalog items, fulfills delivery, gets paid by the licensed entity after borrower acceptance | Admin-managed; merchant portal later if volume justifies |
| Loan Officer / Credit Analyst / Approving Officer | Reviews applications, KYC, affordability; approves within limits | Admin web |
| Cashier / Disbursement Officer | Records/verifies payments, initiates disbursements/payouts | Admin web |
| Collection Officer | Lawful borrower-only reminders within approved templates | Admin web |
| Compliance Officer | Pricing versions (dual approval), listing moderation, regulator reports, TPSP registry | Admin web |
| DPO | Privacy requests, breach incident (72-hour clock), NPC registration | Admin web |
| MLRO | KYC/AML cases and reports | Admin web |
| Accountant / External Auditor | Ledgers, period close, read-only audit access per entity | Admin web (read) |
| Cooperative Credit Committee (deferred) | Member-loan approvals under CASA | Admin web (coop entity) |

## 3. Products (all terms SAMPLE until Decision D-06 is signed)

**Cash loans** — Salary Loan and Small Business Loan in the demo (amount/term ranges and
SAMPLE rates shown there). Production ranges, interest method, fees and eligibility are
owner + counsel policy (REG-D02/D03). Loans ≤ ₱10,000 / ≤ 4 months may fall under the
SEC MC 14 ceilings — the engine classifies coverage per loan (Regulatory §3.5).

**Item installment plans** — catalog of electronics/gadgets/appliances (demo lists 11:
laptop, smartphone, tablet, smartwatch, earbuds; refrigerator, washing machine, TV,
split-type aircon, microwave, rice cooker). Flow: pick item → transparent cash price +
financed amount (RA 3765 separation) → apply → disclose → accept → merchant delivers →
fixed installments → ownership transfers at final payment. Legal form (chattel mortgage
vs conditional sale vs lease) is REG-D09.

**Lender listings** — cash-loan requests and item funding opportunities funded by
lenders. **Blocked for production until REG-D01** (LC 19-person rule vs FC powers;
FundKo precedent). Demo behavior is simulated.

## 4. Functional requirements (numbered for traceability)

**Identity, consent, privacy**
- FR-01 Registration with mobile OTP (single-field `one-time-code` pattern), role selection borrower/lender (a person may hold both, with per-role records).
- FR-02 Layered privacy notice + granular per-purpose consents (service, bureau check, marketing, device permissions), each grant/withdrawal timestamped; **no contact-list access anywhere**.
- FR-03 Data-subject rights inbox (access, rectification, erasure/blocking, portability, objection) with identity verification and SLA timers.
- FR-04 DPO console: processing-system inventory, NPC registration checklist (20-day/10-day timers), breach incident workflow assembling PDBNF content inside 72 hours.

**Borrower**
- FR-10 Product list + calculator preview labeled *estimate*, showing principal, interest, fees, total payable.
- FR-11 Application (multi-step, draft autosave, progress), document upload with status and re-upload dead-end.
- FR-12 Affordability assessment (income, debts, expenses) mandatory before approval; decline with plain-language reason codes + appeal path.
- FR-13 Mandatory pre-consummation disclosure (RA 3765 / MC 20 §20 fields), frozen per loan, acknowledged with timestamp, copy retrievable anytime.
- FR-14 Offer accept/decline with expiry; disbursement only after acceptance to the chosen verified account/channel.
- FR-15 Loans dashboard: schedule, balances, next due date, payment actions; screenshot-is-never-proof notice on pay screens.
- FR-16 Item catalog with filters, drawn/stocked availability, item detail cost breakdown, delivery tracking, ownership confirmation at final payment.
- FR-17 Notifications inbox (reminders to the borrower only) and support/complaints channel.

**Lender**
- FR-20 Lender onboarding (KYC + source-of-funds fields), risk disclosure + suitability acknowledgment before first funding; no assured-return language anywhere.
- FR-21 Listings browse (cash/item), listing detail (amount, term, SAMPLE-real yield basis once REG-D03 exists, funding progress, risk label).
- FR-22 Funding flow with confirmation and hard stop if a listing fills mid-confirmation; partial funding allowed per counsel structure.
- FR-23 Portfolio: funded principal, expected vs received, repayment feed, earnings; withdrawals only from verified received amounts via provider payout.

**Staff / admin web**
- FR-30 Dashboard KPIs, queue counts, regulator timers, aging chart.
- FR-31 Application review queue with affordability + disclosure + documents; approve/reject with reason, approval limits and segregation of duties enforced.
- FR-32 KYC verification queue; payments reconciliation (verified provider results only); disbursement queue with dual control on large amounts.
- FR-33 Listing moderation and catalog/stock management; merchant registry.
- FR-34 Complaints FCPAM: registry, 2-business-day acknowledgement, 30-day resolution, disputed-charge suspension, root-cause MIS.
- FR-35 Collections: borrower-only (plus named guarantor/co-maker) contacts, approved templates identifying entity/OLP, full activity log; TPSP/agent registry exportable for SEC.
- FR-36 Reports: SEC complaint statistics, aging of receivables, entity/CDA/NPC packs per Regulatory Design.
- FR-37 Settings: entity/license display source, OLP registry (brand counter vs capital tier), pricing versions with dual approval, MC 14 ceilings read-only.

**Cooperative (deferred phase)**
- FR-40 Membership lifecycle, share-capital ledger, member-only product gate (hard rule), CASA approvals, promissory notes, DOSRI flags, patronage/interest-on-capital year-end computation, CDA annual pack. Built only after its own gate.

**Platform/readiness**
- FR-50 Entity scoping on every record; separate ledgers per entity; immutable postings with reversals; append-only audit log.
- FR-51 Provider adapters (payments, SMS/email/push, storage, bureau) behind interfaces; sandbox until contracts exist.
- FR-52 App-store readiness: legal entity behind each listing matches the licensed entity; OLP name registered (60-month lock-in awareness).

## 5. Non-functional requirements

Mobile-first 360px base, ≥44px targets, 16px inputs (Web & UX); decimal money server-side only; idempotent webhooks/payments; server-paged lists; masked logs; encryption in transit/at rest; tested backups; Health endpoint on real DB connectivity; audit of every admin action; retention per counsel-set schedule (REG-D10); volume/budget targets from Decision D-05 (open).

## 6. Risks (summary — detail in Regulatory Design §12 and Architecture §11)

Licensing before features (REG-D01 marketplace structure; SEC CA + OLP registration + capital tiers under MC 20); disclosure/pricing violations (MC 14 hard caps, TILA frozen statements); abusive-collection enforcement (guardrails by data model); privacy breach (IDs/biometrics) with 72-hour duties; interest-math errors (engine + oracle tests + accountant examples); item-financing legal form and repossession limits (REG-D09); scope explosion across two sides × two product families × staff tooling (phased backlog with gates).

## 7. Out of scope (production v1 unless a later decision adds it)

Cooperative savings/deposit-taking; secondary trading of lender participations; merchant self-service portal (admin-managed first); collections dialer/contact features of any kind; crypto or foreign-currency lending; real pricing until D-06 signed.

## 8. Open items feeding the Decision Log

Entity structure for lender funding (REG-D01); interest method + real product terms (REG-D02/D03); cooling-off applicability (REG-D04); consolidated MC 18/MC 20 text verification (REG-D05); CIC/ID/liveness choices (REG-D06); cooperative perimeter (REG-D07); AML specifics (REG-D08); item legal form (REG-D09); DPO/NPC/retention/hosting (REG-D10); brand/OLP name (REG-D11, 60-month lock-in); volumes/budget (D-05).
