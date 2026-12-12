# Philippine Lending Marketplace — Regulatory Design and Compliance

**Version:** 1.0
**Date:** 2026-12-06
**Status:** DRAFT — for owner review and Philippines counsel approval. This document designs the system to the laws below; it is not legal advice and creates no compliance claim until counsel confirms the open decisions in §10 and the entity registrations actually exist.
**Standards read:** Index v1.7, Planning v1.0, Design & Architecture v1.2, Coding v1.0,
Web & UX v1.2, Documentation v1.0, Permissions & Security v1.1, File Naming v1.0.
**Changelog v1.0:** First issue. Built from owner request 2026-12-06 (design with RA 9474,
RA 9520, RA 10173, RA 11765, RA 3765, SEC/CDA circulars, NPC and OLP requirements in mind),
the carry-over analysis in `../references/philippine-digital-lending/docs/`, and public sources checked
2026-12-06 (§12). Where a source is a law-firm/news summary rather than the official text,
that is marked — counsel verifies against official issuances before any build gate.

> How to use this file: §2 states the regulatory posture in one page. §3 is the legal
> register (what each law demands). §4–§8 translate each demand into system screens,
> data, jobs and reports. §9 is the signable access matrix. §10–§11 list what only
> counsel/accountant/the owner can decide, and the phase gates that depend on them.
> Requirement IDs (REG-xx) are referenced by later design documents and tests.

---

## 1. Executive summary

The platform is a two-sided lending marketplace (borrowers: cash loans + electronics/
appliance item installments; lenders: funders of listings), built on the carry-over basis
from the previous project: **SEC-regulated lending/financing company first, CDA-regulated
cooperative deferred** (owner decision, Mobile-Prototype-Brief §2). The single most
important design consequence of Philippine law is this:

> **The app brand is not the lender. Every loan, ledger entry and personal-data record
> belongs to exactly one licensed legal entity, and the system must make it impossible —
> not merely discouraged — to lend, disclose, collect or report under the wrong one.**

Four design commitments follow from the legal register in §3:

1. **Entity-of-record model** (REG-01). One shared technology platform, hard entity
   isolation (`entity_id` on every financial and personal record), separate ledgers,
   separate regulator reporting. Cooperative products are visible and bookable only to
   verified members of the cooperative entity; SEC-entity products never touch coop books.
2. **Disclosure before money** (REG-02). No disbursement, merchant payout or lender
   allocation can occur before a frozen, server-computed Truth-in-Lending disclosure
   (RA 3765 / SEC MC 20 §20) has been shown to and acknowledged by the borrower, with
   the signed copy retrievable afterwards (RA 11765).
3. **Pricing guardrails in code** (REG-03). Interest-rate and fee ceilings (SEC MC 14,
   s.2025), responsible-pricing and affordability duties (RA 11765) are enforced by the
   pricing engine as hard blocks, versioned by product — never by staff discipline alone.
4. **Privacy and conduct by construction** (REG-04). RA 10173 duties (DPO, NPC
   registration, 72-hour breach workflow, granular consent, data-subject rights) and the
   collections prohibitions (no contact-list access, no shaming, identified senders) are
   built into the data model, so the abusive path cannot be taken even if a user asks.

**Out of scope of this document:** the commercial terms themselves (rates, fees, limits —
owner/counsel policy, Decision-Log D-06 in the previous project), tax treatment
(accountant), and the final choice of licensed-entity structure for the lender side
(§10, REG-D01 — the one decision that can change the architecture).

---

## 2. Regulatory posture — the decisions the design must encode

### 2.1 Two entities, sequenced

| Entity | Regulator | Laws | Launch phase |
|---|---|---|---|
| Lending company (LC) and/or financing company (FC) — *type is an open counsel decision, §10 REG-D01* | SEC | RA 9474 (LC), RA 8556 (FC), RA 11765, RA 3765, SEC MC 14 s.2025, SEC MC 20 s.2026, SEC MC 18 s.2019 conduct rules | **Phase 1** |
| Multipurpose cooperative with credit operations | CDA | RA 9520 (Phil. Cooperative Code), RA 11364 (CDA Charter), CDA MC 2024-07, MC 2026-02, CDA MC 2012-05 (TILA for coops) | **Deferred phase** (approved in the brief; designed here, built later) |

NPC (RA 10173) supervises **both** entities as personal information controllers. AML
duties (RA 9160, as amended) also ride on the SEC entity as a covered person — counsel to
confirm the cooperative's exact AMLA posture (§3.10).

### 2.2 The marketplace question (must be answered before lender-side production build)

The brief's lender side lets individual lenders fund borrower listings. Two statutory
definitions collide with that idea *(verify with counsel — REG-D01)*:

- A **lending company** (RA 9474) grants loans "from its own capital funds or from funds
  sourced from **not more than nineteen (19) persons**." A public marketplace with
  hundreds of individual funders does not fit that definition.
- A **financing company** (RA 8556) extends credit by direct lending, discounting/
  factoring, buying contracts and chattel mortgages, or financial leasing — and may fund
  itself from public borrowing. Item-installment financing (buying merchant receivables,
  chattel mortgages over the item) fits an FC's powers more naturally than an LC's.

The SEC's sanction of FundKo for unauthorized lending activity and unauthorized
solicitation of investments from the public is the standing warning for this model
(public sources, §12). **Design assumption until counsel decides otherwise:** the licensed
LC/FC is the lender of record on every listing; individual "lenders" participate only
through whatever structure counsel approves (e.g., the FC borrows/funds at its own level
and allocates returns contractually, or lenders contract directly under a counsel-cleared
venue model). The data model in §6 supports both — `lender_participations` hang off a
listing whose counterparty of record is always the licensed entity — but **no lender-side
production flow ships until REG-D01 is signed**. The current demo is simulated and labeled
SAMPLE for exactly this reason.

### 2.3 What "compliant by design" means in this system

Every legal duty in §3 is implemented in one of four ways, and the design says which:

- **Hard gate** — the workflow cannot proceed (e.g., disbursement before disclosure
  acknowledgement; offer above a rate ceiling; coop product to a non-member).
- **Record** — the system creates the evidence the regulator will ask for (frozen
  disclosure statement, consent ledger entry, complaint registry row, audit trail).
- **Timer** — a deadline is computed and escalated (2-business-day complaint
  acknowledgement, 72-hour breach notification clock, NPC update windows).
- **Configuration owned by counsel** — values that change by circular (ceilings, capital
  tiers, retention periods) live in versioned, dual-approved configuration, never in code.

---

## 3. Legal register — what each law demands

### 3.1 RA 9474 — Lending Company Regulation Act of 2007 (SEC)

- A lending company is a **corporation** engaged in granting loans from its own capital
  or funds sourced from not more than 19 persons (per SEC MC 14 s.2025 definition).
  Individuals may not operate as lending companies.
- No lending business without an SEC **Certificate of Authority (CA)**; the CA regime
  continues under SEC MC 20 s.2026 (§3.6): one CA per company, covering all its OLPs.
- Minimum paid-up capital for **new** LCs is now **₱5,000,000** under SEC MC 20 s.2026
  (superseding the ₱1M figure still quoted in older commentary; existing entities have
  transition rules — counsel confirms which tier applies).
- LCs must keep proper books, submit reports, allow SEC examination, and observe the
  prohibition on unfair collection practices; officers can be personally liable.
- **System:** REG-01 entity registry stores CA number, SEC registration number, capital
  tier and validity; the app must display corporate name + SEC registration + CA number
  (MC 20 §4.1 — production gate, §7.1). No loan can be booked to an entity whose CA
  record is not `active`.

### 3.2 RA 8556 — Financing Company Act of 1998 (SEC) — *included because the marketplace/item model likely needs it*

- An FC primarily extends credit facilities by direct lending, discounting/factoring,
  buying contracts, chattel mortgages or other evidence of indebtedness, or financial
  leasing of movables/immovables. Banks, coops and other specially-regulated lenders are
  excluded from the definition.
- New FC minimum paid-up capital under SEC MC 20 s.2026: **₱15,000,000**, with higher
  tiers per OLP (§3.6).
- **System:** the item-installment flow is designed as FC-style financing: the licensed
  entity finances the purchase (merchant is paid by the entity, borrower owes the entity,
  a chattel record proves ownership transfer at final payment — §7.5). Whether the
  operating entity is an LC, an FC, or both under one CA is REG-D01.

### 3.3 RA 11765 — Financial Products and Services Consumer Protection Act + SEC FCPA IRR (SEC MC 5, s.2023)

Applies to financing/lending companies and their OLPs. Duties the system must encode:

- **Transparency & responsible pricing (REG-02/03).** Full breakdown of pricing and all
  costs available before contracting, on every platform the provider owns/uses; changes
  to terms must be given to the consumer. The provider must have **internal written
  responsible-pricing policies** (the policy lives outside the code; the code enforces
  the approved values).
- **Affordability & suitability.** Credit assessment must include measures against
  **over-indebtedness** — income, existing debts and living expenses are mandatory
  inputs before approval, not optional fields (§7.3). Consumers with insufficient
  information must be warned they cannot be assessed properly.
- **Cooling-off.** Where the Commission requires it for a product, a cooling-off period
  of **not less than 3 business days** after signing, with penalty-free cancellation
  (processing costs only as approved), clear cancellation/notice/refund mechanics.
  Whether mandatory cooling-off applies to each loan product is a counsel determination
  (REG-D04); the system implements it as a per-product setting so either answer is
  buildable without redesign.
- **Prepayment.** Borrowers may prepay in whole or part before maturity; only reasonable,
  disclosed administrative costs may be charged. The schedule screen must show the
  prepayment figure computed by the engine, not a staff estimate.
- **Marketing accuracy.** Ads/materials must be true and not misleading, and must carry:
  the provider's internal complaints-unit contact, a statement that the provider is a
  **regulated entity**, and the SEC authorized department's contact. The provider is
  legally responsible for all statements in its materials — including generated ones.
- **Copies and proof.** Consumers get a copy (physical or digital) of everything signed/
  consented to, and an electronic proof of transaction immediately after completion.
- **Abusive collection is prohibited** (summary): threats/coercion, false representations,
  disclosure or publication of borrower names/personal information, communicating loan
  information to third parties, and the MC 18 s.2019 contact-list practices (§3.7).
- **FCPAM — complaints mechanism (REG-08).** A single consumer-assistance mechanism:
  acknowledge complaints/inquiries within **2 business days**; resolve within **30
  calendar days**; keep an electronic **registry** with actions taken and status; run
  management-information analysis for recurring/systemic issues; defined escalation;
  while a disputed amount/unauthorized transaction is investigated, **suspend interest,
  fees and charges** on it or give similar accommodation. Consumers may elevate to the
  SEC after 30 days unresolved, or within 15 days of an unsatisfactory answer.
- **Third-party service providers (TPSPs).** The provider must disclose to the SEC its
  list of collection/marketing TPSPs, including registered mobile numbers of individual
  agents. The system maintains the agent registry as a reportable record (§7.6).

### 3.4 RA 3765 — Truth in Lending Act (TILA) + SEC MC 20 §20 + CDA MC 2012-05

Before the transaction is consummated, the borrower must receive a clear written
disclosure stating, as applicable: (1) cash/delivered price of what is acquired;
(2) down payment/trade-in credited; (3) the difference; (4) itemized non-credit charges;
(5) total amount financed; (6) finance charge in pesos and centavos; (7) the finance
charge as a rate — simple annual rate on outstanding balance, or **EIR** for installment
loans (BSP Circular 730 method, adopted in MC 14's EIR definition and MC 20 §20).

SEC MC 20 §20 makes this explicit for OLPs: at OLP opening and at the latest **prior to
loan confirmation**, disclose prominently and comprehensibly: total approved loan amount;
total amount to be disbursed (net proceeds); interest rate(s) monthly and the
corresponding EIR where applicable; all other fees/charges forming the total cost —
plus, by design, the payment schedule, late charges and prepayment terms. Violation
carries borrower recovery (twice the finance charge, capped) and willful-violation fines/
imprisonment under RA 3765 §6 — figures in the statute are old; the reputational and SEC
consequences are the operative risk.

**interest-method warning (REG-D02):** TILA rules for banks require interest on the
**outstanding balance**, not flat on original principal. The demo calculator uses flat
SAMPLE pricing to illustrate disclosure; production must use the method counsel confirms
for this entity type. The engine supports both strategies; the product record states
which is active, and the disclosure must describe it in plain words.

For the cooperative, CDA MC 2012-05 (TILA rules for coops) applies the same duty, and
CDA MC 2024-07 §2 requires the true and effective cost of borrowing to be **integral to
every loan contract** (promissory note included).

**System (REG-02):** a `disclosure_statements` record is generated by the pricing engine,
frozen at offer, rendered identically in-app and as a downloadable document, acknowledged
with timestamp, and attached to the loan forever. Calculator previews are labeled
estimates and can never become an offer without regenerating this record.

### 3.5 SEC MC 14, s.2025 — Recalibrated interest/fee ceilings (effective 1 Apr 2026)

Applies to **unsecured, general-purpose loans ≤ ₱10,000 with tenor ≤ 4 months** entered,
restructured or renewed on/after 1 Apr 2026 (FCs and LCs):

| Ceiling | Value |
|---|---|
| Nominal interest rate | ≤ 6% per month (~0.20%/day) |
| Effective interest rate (incl. all fees, excl. penalties) | ≤ 12% per month (~0.40%/day) |
| Late/non-payment penalty | ≤ 5% per month on the outstanding scheduled amount due |
| Total cost cap (interest + all fees + penalties) | ≤ 100% of the amount borrowed, regardless of age of loan |

Anti-circumvention is expressly prohibited: restructuring/repackaging to evade coverage,
**splitting loan amounts**, recharacterizing fees, shifting tenor, simulated collateral,
sham guarantors, disguised charges. Sanctions escalate: ₱50,000 first offense; up to
₱1M and/or 60-day suspension second; revocation of CA and incorporation third.

**System (REG-03):** the current SAMPLE quote engine treats cash loans ≤ ₱10,000
and ≤ 4 months as covered, and automatically lowers nominal interest, fees and
the disclosed late-penalty rate where necessary. It recomputes the rounded schedule,
checks EIR and scheduled finance charges, and records the adjustments in the quote
and frozen disclosure; an offer still blocks if the adjusted quote fails a ceiling.
It does **not** yet classify secured/specific-purpose cash products, enforce the
100% cap against penalties accrued after booking, or block disbursement based on
accrued charges. Those controls, and anti-circumvention detection for repeat or
split loans, remain required before production. Loans outside the coverage box
(>₱10,000, >4 months, secured item loans) are **not** unregulated — RA 11765 responsible
pricing, TILA disclosure and Civil Code unconscionability/usury doctrine still apply;
the engine records why each loan is outside MC 14 coverage.

### 3.6 SEC MC 20, s.2026 — Prudential, disclosure and market-conduct framework; OLP moratorium lifted

Signed 7 Jul 2026; moratorium (MC 10 s.2021) lifted **1 Aug 2026** for OLPs disclosed in
full compliance — lifting is not automatic approval. Key provisions *(from secondary
publications of the circular; counsel verifies the official text — §12)*:

- **Single CA.** One CA per FC/LC covers the company and all its OLPs. OLPs are channels
  of the licensed company, not separate entities/branches.
- **OLP identity.** An OLP is identified by its distinct borrower-facing brand/app name.
  Each OLP name is registered/disclosed to the SEC (as a trade/business name), uniquely
  tied to one company, and in-app surfaces must show the company's **corporate name, SEC
  registration number and CA number**. Name changes are restricted by a **60-month
  lock-in** from disclosure (unless rules/SEC approval allow) — brand choice (old
  Decision D-04) is now also a multi-year regulatory commitment.
- **Capital & OLP count.** New LC ₱5M / FC ₱15M minimum paid-up capital. OLP operations
  need capital per OLP — LC: ₱10M (1 OLP) rising ₱10M per additional OLP to ₱50M (5);
  FC: ₱20M (1) to ₱100M (5). **Maximum 5 OLPs.** Net worth (latest audited FS) must be
  maintained at or above the applicable requirement. Existing OLPs had 12-month
  transition compliance; undisclosed OLPs are deemed delisted.
- **Operations.** OLPs must maintain audit logs, transaction traceability and access
  controls. Changes to an OLP (rename, transfer, migration, discontinuance) must be
  disclosed and do **not** extinguish liabilities, complaints or proceedings.
- **Disclosure & collections.** TILA disclosure per §3.4; collection communications must
  identify the registered FC/LC name and/or the specific OLP, or they are deemed
  unauthorized (borrower may disregard them). Strict compliance with MC 18 s.2019 conduct
  rules and the FCPA IRR is restated.
- MC 20 repeals/amends MC 19 s.2019 (advertising), MC 10 s.2021 (moratorium), the
  MC 18 penalties issuance, MC 3 s.2022 (business plan) and inconsistent parts of
  MC 5 s.2023. **Design rule:** build to the strictest surviving common denominator and
  let counsel confirm the consolidated text (REG-D05).

**System (REG-05):** `olp_registrations` records (brand, app/domain/store links, SEC
disclosure date, lock-in end date, status) with a hard counter against the capital tier;
license-display configuration rendered in-app, in ads and in collection templates from
the entity registry — never hard-coded per screen.

### 3.7 SEC MC 18, s.2019 — conduct rules that survive (via MC 20 §25)

Unfair collection practices include (summary): threats absent judgment; profane/obscene
language; disclosing loan status to third parties; posting personal data on social media;
shaming communications; and — critically for software — **contacting persons in the
borrower's contact list** (other than named guarantors/co-makers) is an unfair practice
**even with the borrower's consent**. Blanket device-permission consent in Terms is not
valid consent for contacts; any permitted use is for credit scoring only, never
collections, and the current design answer is stronger: **the system has no contact-list
feature at all** (REG-06). Historical MC 18 duties also include registering the platform
and its third-party providers, EIR disclosure in marketing, and privacy/permission
flowcharts — now largely carried forward by MC 20 (§3.6); counsel confirms the current
consolidated obligation set (REG-D05).

### 3.8 RA 10173 — Data Privacy Act of 2012 + NPC circulars (both entities)

The platform is a high-volume processor of sensitive personal information (government
IDs, biometrics/selfies, financial data, transaction history). Design duties:

- **Roles.** Each licensed entity is a personal information controller (PIC) for its own
  borrowers/lenders/members; cloud, SMS, payment, bureau and merchant vendors are
  processors (PIPs) under contract. A **DPO** must be appointed; one registered DPO may
  serve both entities only if each is registered separately (NPC Circ. 2022-04 §8).
- **NPC registration (REG-07).** Mandatory registration of data processing systems and
  the DPO applies when any threshold is met — ≥250 employees, **sensitive personal
  information of ≥1,000 individuals**, or processing likely to pose risk (which expressly
  includes automated decision-making/profiling systems and publicly facing online/apps).
  A lending platform will almost certainly be mandatory-registrable. Register within
  **20 days** of system commencement/DPO appointment; update within **10 days** of
  changes; otherwise file the sworn declaration. The system of record (DPS inventory)
  is maintained in the compliance console (§7.4).
- **Lawful basis & consent granularity (REG-06).** Every processing purpose has a stated
  lawful basis; consents are separate toggles per purpose (credit-bureau check, marketing,
  device permissions) — never bundled. Withdrawal must be as easy as granting and must
  actually stop the processing (jobs enforce it).
- **Data-subject rights (REG-07).** Access, rectification, erasure/blocking, portability,
  objection and damages claims are handled through a rights-request inbox with identity
  verification, IRR-prescribed timelines tracked as timers, and logged outcomes. Rights
  are limited where law requires retention (loan/KYC records) — the response templates
  say so plainly instead of silently refusing.
- **Breach notification (REG-07).** Where a breach involves sensitive personal information
  (or identity-fraud-capable data), unauthorized acquisition is reasonably believed, and
  real risk of serious harm is likely: notify the **NPC and affected data subjects within
  72 hours** of knowledge/reasonable belief (NPC Circ. 16-03; clearly-defined exceptions
  only); no delay where ≥100 subjects are affected or sensitive data disclosure harms the
  subject; fuller report follows (5 days in the ≥100 case). Submissions go through the
  NPC's PDBNF/DBNMS channel; non-notifiable incidents are documented for the Annual
  Security Incident Report. PIPs must report to the PIC without delay by contract.
  The incident module (§7.4) runs this clock and assembles the notification content.
- **Security & accountability.** Organizational, physical and technical measures
  proportionate to sensitive data: encryption in transit/at rest, least-privilege access,
  masked logs, audit trails, tested backups (Permissions & Security Standard).
  Privacy impact assessments for high-risk processing; data-sharing/processing agreements
  with every vendor; retention schedule with disposal jobs (§8); storage-region decision
  recorded with the DPO (cross-border safeguards if data leaves the PH).

### 3.9 RA 9520 — Philippine Cooperative Code of 2008 + RA 11364 + CDA circulars (deferred phase)

- A cooperative is a CDA-registered, member-owned juridical entity. Multipurpose
  cooperatives combine ≥2 business activities (registration requirements incl.
  feasibility, capitalization and — for transformation — 2 years of operation,
  CDA MC 2015-07). Credit operations serve **members only** (RA 9520 Art. 114 ff.; the
  coop is owned by its member-borrowers — there are no outside "lender-investors" in a
  coop the way the SEC marketplace has funders).
- Governance and distribution follow the Code/bylaws: general assembly supremacy,
  board/committees (including credit and audit committees), statutory reserve allocations,
  **interest on share capital** and **patronage refunds** computed and reported annually,
  books kept **separately for each business activity**.
- **CDA MC 2024-07 (operations of cooperatives engaged in credit services):** board-approved
  written credit policies (product limits, maturities, rates, acceptable collateral);
  credit evaluation on the **5 Cs**; **no loan approval without prior investigation**;
  credit information files (per CDA MC 2019-01); approvals only under a board-approved
  **Codified Approving and Signing Authority (CASA)**; a **promissory note for every loan**
  (amount, date, due date, rate, terms); loans covered by insurance/loan-protection plan;
  DOSRI (directors/officers/staff/related interests) discipline; monthly delinquency
  reporting to the board; TILA disclosure integral to the contract (CDA MC 2012-05);
  RA 11765 compliance expressly within scope.
- **CDA MC 2026-02 (risk-based supervision of cooperatives engaged in lending):** a
  documented risk-management system (board-approved policy, designated unit/committee,
  risk reporting to the board); annual report pack including, among others: business
  operation review, DOSRI schedule, secured/unsecured loan schedules, aging of
  receivables, single-borrower and immediate-family schedule, interest-on-share-capital
  and patronage-refund computations, top-20 borrower exposures, investment schedule,
  contracts list, cases list, and a CEO/GM compliance certification.

**System (REG-09, deferred phase):** membership lifecycle (application → approval →
share-capital subscription ledger), member-only hard gate on coop products, CASA matrix
enforced in approval workflow, promissory-note generation, DOSRI related-party flags,
year-end patronage/interest-on-capital computation jobs (rates GA/Board-approved and
versioned), and one-click generation of the CDA annual pack from the ledgers (§7.7).
Cooperative **savings/deposit** features are out of scope until counsel confirms the
regulatory perimeter (REG-D07).

### 3.10 AML overlay — RA 9160 (as amended), SEC supervision

Lending/financing companies are AMLA covered persons required to have an AML/CFT program
supervised by the SEC: customer identification (KYC), record keeping, transaction
monitoring, and reporting of covered/suspicious transactions through prescribed channels.
**System (REG-10):** KYC document gates, customer risk rating, screening flags
(PEP/sanctions — vendor decision open), MLRO role with case queue, and retention aligned
to AMLA record-keeping periods. Exact thresholds, forms and the cooperative's AMLA
posture are counsel/MLRO confirmations (REG-D08); the data model stores the fields those
reports need from day one so retrofitting is not required.

---

## 4. System architecture — compliance modules

One modular backend (carry-over basis: NestJS/TypeScript API + PostgreSQL; borrowers and
lenders on mobile-first clients; staff on admin web). Compliance is a set of modules
beside the lending core, each owning REG requirements:

```
                        ┌── Entity & Licensing Registry (REG-01/05)
Borrower/Lender apps ───┤
Staff admin web ────────┼── Pricing & Disclosure Engine (REG-02/03)
                        ├── Credit & Affordability (RA 11765) (REG-03)
                        ├── KYC/AML & Documents (REG-10)
Mobile/API ─────────────┼── Privacy Center: consents, rights, breach (REG-06/07)
                        ├── Collections Guardrails (REG-06)
                        ├── Complaints FCPAM (REG-08)
                        ├── Item Financing & Merchants (REG-02/03)
                        ├── Lender Marketplace (gated by REG-D01)
                        └── Cooperative Module — deferred phase (REG-09)
Every module ──► entity_id scoping ──► append-only audit log ──► regulator report pack
```

Cross-cutting rules: decimal money on the server only; posted financial records immutable
(corrections by reversal); payments succeed only on verified provider results (a
screenshot is never proof); every admin decision audit-logged; list endpoints server-paged.

---

## 5. UI/UX design — where the law becomes screens

Borrower/lender screens are mobile-first (360px base) per Web & UX Standard v1.2; the
disclosure and consent screens below are legal surfaces, not marketing screens.

**Borrower flow (production):** license footer (corporate name, SEC reg. no., CA no.,
complaints contact) visible from first screen → layered privacy notice + granular
consents (separate toggles; no contacts permission anywhere) → affordability questionnaire
(income, debts, expenses) → product/calculator preview clearly labeled *estimate* →
application → **mandatory disclosure screen** (total loan amount; net disbursed; monthly
rate + EIR; every fee itemized; finance charge in ₱; total amount financed; schedule;
late/prepay terms; cooling-off notice where the product requires it) → acknowledgment
recorded with timestamp → offer → acceptance → disbursement only after acceptance.
Offer expiry is a visible dead-end with a plain-language explanation.

**Item flow adds:** cash price, down payment (if any) and amount financed as separate
lines (RA 3765 §4); merchant identity; delivery acceptance; ownership-transfer notice
("yours after the final payment on <date>").

**Lender flow adds (post REG-D01):** risk disclosure before first funding (capital at
risk, no assured return, illiquidity until repayment), suitability acknowledgment,
per-listing entity-of-record name, and funding confirmation restating amount, expected
(SAMPLE in demo) yield basis and term. Marketing copy screens borrow the §3.3 required
elements (complaints contact, regulated-entity statement, SEC contact).

**Dead-ends shown on purpose:** ceiling breach at calculator (product capped with
explanation), affordability failure (decline reasons + appeal path), expired offer,
fully-funded listing, rejected document re-upload, disputed-charge suspension notice
during complaint investigation, privacy-rights request received confirmation.

---

## 6. Database schema implications

Shared core with `entity_id` on every financial/personal table (Design Standard §1).
New/changed records owned by this design:

| Record | Holds (key fields) | REG |
|---|---|---|
| `entities`, `entity_licenses` | Legal name, SEC/CDA registration no., CA no., type (LC/FC/coop), capital tier, status, validity dates | 01/05 |
| `olp_registrations` | Brand/OLP name, app + domains + store links, disclosure date, 60-month lock-in end, status (active/delisted/retired) | 05 |
| `product_terms_versions` | Entity, product, coverage class (MC 14 in/out + reason), NIR/EIR caps applied, interest method, fee schedule, cooling-off flag, effective dates, dual-approval refs | 02/03 |
| `disclosure_statements` | Frozen TILA computation (amounts, finance charge ₱, EIR, schedule), offer ref, borrower acknowledgement timestamp/channel, document hash | 02 |
| `affordability_assessments` | Income, existing debts, living expenses, resulting capacity result, decline reason codes, appeal status | 03 |
| `consents` | Person, purpose key, grant/withdraw timestamps, notice version, channel | 06 |
| `privacy_requests` | Right exercised, identity verification state, SLA timers, outcome | 07 |
| `breach_incidents` | Detection/knowledge timestamps (72h clock), scope, subjects affected, NPC/subject notification records, ASIR flag | 07 |
| `complaints` (FCPAM) | Category, acknowledgment ≤2 bd, resolution ≤30 cd timers, dispute-suspension flag, escalation, root-cause tags | 08 |
| `collection_activities` | Borrower-only (+guarantor/co-maker) targets, approved template id, sender identification, channel, outcome; TPSP + agent registry refs | 06 |
| `tpsp_agents` | Vendor, agent name, registered mobile no. (for SEC list), accreditation status | 06/08 |
| `coop_memberships`, `share_capital_ledger` | Member status, share subscriptions/payments, patronage & interest-on-capital year-end allocations | 09 |
| `dosri_flags` | Related-party borrower/officer relationships, exposure vs CDA limits | 09 |
| `item_collateral`, `merchant_registry` | Item, cash price, financed amount, chattel/ownership record + transfer date, merchant qualification docs | 02 |
| `lender_participations` | Listing, funder, amount, allocation timestamp — always under the entity of record (post REG-D01) | 01 |
| `retention_policies`, `legal_holds` | Record class, retention period (counsel-set), disposal/hold state | 07/10 |

---

## 7. Module design detail

### 7.1 Entity & licensing registry (REG-01/05)
Admin screens (desktop-first, phone-usable): entity/license CRUD with dual control;
OLP registry with the capital-tier counter (LC ₱10M/head… FC ₱20M/head, max 5) fed by a
net-worth figure transcribed from the latest audited FS (system never invents it);
expiry alerts; and a **license display service** that renders corporate name, SEC reg.
no., CA no. and complaints contacts into app footers, ads, disclosure statements and
collection templates from one source. Acceptance: an unlicensed/inactive entity cannot
be selected on any loan, ad or template.

### 7.2 Pricing & disclosure engine (REG-02/03)
Server-side decimal engine (interest method per REG-D02). Pipeline per offer:
classify coverage → compute NIR/EIR/total cost → assert ceilings (hard block) →
generate schedule → freeze `disclosure_statements` → acknowledgement gate → (later)
accrual monitor enforcing the 100% total-cost cap and penalty caps. Anti-circumvention
watchlist: repeated just-under-₱10,000 loans, rapid re-borrowing, fee recharacterization
attempts — flagged to Compliance, never auto-blocked without review.
Acceptance: breaching offers cannot be generated in UI or API; changing a ceiling
requires a new `product_terms_versions` row with counsel approval reference.

### 7.3 Affordability, credit & decline handling (REG-03)
Mandatory capacity assessment before approval; concurrency and indebtedness limits from
versioned policy; decline letters state reason codes in plain language and the appeal
channel; bureau checks (if adopted, REG-D06) run only under a separate consent toggle,
with adverse-action handling designed in (notice, dispute path).

### 7.4 Privacy center (REG-06/07)
DPO console: DPS inventory (per entity, incl. publicly facing apps), NPC registration
checklist with 20-day/10-day timers, sworn-declaration alternative record, PIA register,
vendor/DPA register, retention schedule + disposal jobs. Data-subject rights inbox with
SLA timers and template responses. Breach module: incident record starts the 72-hour
clock at knowledge; assembles PDBNF content (nature, records/subjects affected,
consequences, measures); tracks NPC + individual notifications; flags ASIR items.
Acceptance: withdraw-consent stops the related processing job; breach drill completes
notification assembly inside the clock.

### 7.5 Item financing & merchants (second product family)
Merchant qualification (registration, permits, payout account verification — checklist
owned by counsel); financed purchase flow separates cash price / down payment / amount
financed; merchant payout only after borrower acceptance + disclosure; delivery
acceptance recorded; chattel/ownership record transfers on final payment; default path
is regulated collections only — the system contains **no** self-help repossession action,
only a counsel-gated legal-process status (§10 REG-D09).

### 7.6 Collections guardrails (REG-06)
Data model contains borrower and named guarantor/co-maker contacts only — there is no
contact-list entity to misuse. Templates are approved, versioned and must identify the
entity/OLP; every send is logged (`collection_activities`); agent registry (incl.
registered mobile numbers) exportable for the SEC TPSP list; disputed-amount flag
suspends charges and pauses dunning for the disputed part. Staff training records are
tracked as a compliance checklist item.

### 7.7 Cooperative module — deferred phase (REG-09)
Membership workflow, share-capital ledger (separate books per activity), member-only
product gate (hard: coop products render only when `coop_memberships.status = active`),
CASA approval matrix, promissory-note generation from the frozen disclosure, DOSRI
flags with exposure limits, delinquency aging, and the year-end CDA pack generator
(§3.9 list) driven by GA/Board-approved allocation rates in versioned configuration.
Activation requires its own approval gate and CDA readiness sign-off.

### 7.8 Complaints FCPAM & regulator reporting (REG-08)
Single registry for complaints/inquiries/requests across app, hotline and email;
2-business-day acknowledgment and 30-calendar-day resolution timers with escalation;
dispute charge suspension; MIS root-cause dashboard; quarterly complaint-statistics
output in the SEC template shape (machine-readable); export packs for SEC (entity),
CDA (coop) and NPC (ASIR/breach history). Acceptance: every timer breach escalates to
the Compliance Officer before it breaches.

---

## 8. Security and privacy notes (Design Standard §3)

Always-on: TLS everywhere, encryption at rest for documents, least-privilege DB user,
masked logs (no full IDs/tokens in logs), append-only audit log of admin actions,
tested backups, health endpoint reporting real DB status. Sensitive-data flag: this
system holds government IDs, biometrics and financial records — driving the §9 access
matrix, DPO appointment and counsel review. Deferred with triggers: stronger token
signing and malware scanning of uploads added when real document volume starts (upload
content validated by magic bytes from day one per Coding Standard §7); full SIEM
deferred until volume justifies.

---

## 9. Access matrix (signable)

`entity_id` scoping applies to every row; "own entity" = the staff member's assigned
entity(ies). C = create, V = view, E = edit, — = none. Delete is never granted on
financial records (reversals only).

| Record | Borrower | Lender | Credit staff | Approval/CASA | Compliance Officer | DPO | MLRO | Coop Credit Cmte. | External auditor |
|---|---|---|---|---|---|---|---|---|---|
| Own applications/loans | C,V | — | V (own entity) | V | V | — | — | — (SEC books) | V (entity) |
| Disclosure statements | V (own) | — | V | V | V | — | — | V (coop loans) | V |
| Pricing/terms versions | — | — | — | — | C (dual-approve) | — | — | C (coop, Board appr.) | V |
| KYC documents | C (upload) | C | V | V | V | V (rights cases) | V | V (members) | V (sampled) |
| Consents & privacy requests | C (own) | C (own) | — | — | V | C,V,E | — | V (member rights) | — |
| Breach incidents | — | — | — | — | V | C,V,E | V | V (coop incidents) | — |
| Complaints | C (own) | C (own) | V | V | C,V,E | V (privacy complaints) | V | V (coop) | V |
| Collections activities | V (own) | — | C,V | V | V | — | — | V (coop) | V |
| Ledgers & payments | V (own) | V (own participations) | C (record) | V | V | — | V | V (coop) | V |
| Coop membership/share capital | C (apply) | — | — | — | V | — | — | C,V,E | V |
| DOSRI / related-party | — | — | V (flagged) | V | V | — | V | V | V |
| Regulator report packs | — | — | — | V | C,V (submit) | C (NPC) | C (AML) | V | V |

Entity scoping: SEC-entity staff see **no** coop loan/membership records and vice versa;
the shared `persons` identity (if counsel approves it for the cooperative phase) is
reachable only through the caller's own entity link, and cross-entity visibility
defaults to none.

---

## 10. Open decisions — counsel/accountant/owner (gates, not assumptions)

| ID | Decision needed | Why it gates design | Needed by |
|---|---|---|---|
| REG-D01 | Licensed-entity structure for the marketplace: LC vs FC vs both; lawful role of individual lenders (fundKo risk) | Determines who may lend, how lender funds may be solicited/held, capital tier | Before any lender-side production build |
| REG-D02 | Interest computation method (outstanding-balance vs flat) per entity type + early-settlement rebate formula | Disclosure wording, engine strategy, borrower fairness | Before pricing engine build (accountant-checked examples) |
| REG-D03 | Real product terms (rates/fees/limits/tenors) per product, incl. MC 14 coverage choices | All SAMPLE values are placeholders until signed | Pricing engine config |
| REG-D04 | Cooling-off applicability per product (RA 11765) | Borrower screens, disbursement timing | Offer-flow build |
| REG-D05 | Consolidated current text of MC 18 (2019) conduct rules + MC 20 official text verification | Collections templates, ad rules, penalty exposure | Collections/marketing build |
| REG-D06 | Credit bureau (CIC) use, accepted IDs, liveness vendor vs manual review | Consent screens, decline handling, vendor DPAs | Onboarding build |
| REG-D07 | Cooperative scope: savings/deposit features in or out; membership/share-capital rules; patronage & interest-on-capital rates process | Coop module perimeter (BSP/CDA boundary) | Cooperative phase gate |
| REG-D08 | AML program specifics: thresholds, screening vendor, reporting channels, coop posture | MLRO module, retention alignment | KYC build |
| REG-D09 | Item-financing legal form (chattel mortgage vs conditional sale vs lease), default/repossession lawful path, merchant contract terms | Item flow screens and statuses | Item-financing build |
| REG-D10 | DPO appointment, NPC registration posture, retention periods per record class, hosting region | Privacy center config, timers, disposal jobs | Privacy build (DPO/counsel) |
| REG-D11 | Brand/OLP name (60-month lock-in), complaints contacts, support hours/languages | License display, ads, FCPAM identity | Pre-license (owner + counsel) |

---

## 11. Development phases and sign-off gates

| Phase | Delivers | Sign-off before next phase |
|---|---|---|
| **0 — Prototype (done)** | Phone-framed simulated demo, SAMPLE-labeled, disclosure-first flows | Owner review of demo; answers to brief Q1–Q6 |
| **1 — SEC entity + one OLP** | Entity/licensing registry, pricing & disclosure engine with MC 14 hard caps, affordability, KYC gates, privacy center basics (consents, rights, breach clock), FCPAM, collections guardrails, lender side **only if** REG-D01 cleared | Counsel memo on REG-D01/D02/D04/D05; accountant sign-off on computation examples; owner approval of this document + plan (approval gate) |
| **2 — Item financing** | Merchant registry, chattel/ownership records, delivery acceptance, merchant payout controls | Counsel sign-off on REG-D09 legal form |
| **3 — Cooperative (deferred)** | Membership, share capital, CASA, promissory notes, DOSRI, CDA report pack | CDA readiness + counsel sign-off on REG-D07; separate approval gate |

Per-phase acceptance is observable (e.g., "an offer above the MC 14 NIR ceiling cannot be
generated via UI or API"; "a breach record opened at T+0 assembles the PDBNF contents
before T+72h"), never "module complete".

---

## 12. Regulatory risks (summary)

Lending outside licensed authority or soliciting lender funds without the right entity
form (the FundKo precedent) is the project-killing risk — mitigated by REG-01/REG-D01
gates. Misleading disclosure (RA 3765) and ceiling circumvention (MC 14 §5) create
per-loan liability — mitigated by frozen disclosures and engine hard blocks. Contact-list
or shaming collections are the fastest route to enforcement and app-store removal —
mitigated by a data model that cannot hold a borrower's contacts. A personal-data breach
involves IDs and biometrics — mitigated by REG-06/07 controls and a rehearsed 72-hour
workflow. Cooperative/SEC book commingling would violate both regulators — mitigated by
`entity_id` everything and the §9 matrix.

## 13. Sources (checked 2026-12-06 — counsel verifies official texts)

- SEC MC No. 14, s.2025 (recalibrated ceilings; official PDF via SEC/Ablola mirror) — caps, coverage, anti-circumvention, sanctions, effectivity 1 Apr 2026.
- SEC MC No. 20, s.2026 (prudential/disclosure/market-conduct; moratorium lifted 1 Aug 2026) — as published/summarized by SY & Partners (14 Jul 2026), SyCipLaw (10 Jul 2026), LabanPH explainer (updated 22 Nov 2026), FintechNewsPH and RegAlert reproduction of the circular text (single CA, OLP registration/lock-in, capital tiers, TILA §20, collections §25). **Verify against the official SEC issuance.**
- SEC MC No. 5, s.2023 (FCPA IRR) — affordability, cooling-off, prepayment, marketing, abusive collection, FCPAM 2-day/30-day rules, TPSP disclosure (official PDF via ASG mirror).
- RA 3765 text (LawPhil / Supreme Court e-Library) and BSP Circular 730 s.2011 (EIR/outstanding-balance method).
- RA 10173 framework: NPC Circular 2022-04 (DPS/DPO registration thresholds, 20-day/10-day windows) and NPC breach guidance/Circular 16-03 (72-hour rule, PDBNF, ASIR) via privacy.gov.ph.
- RA 9520 (CDA site), CDA MC 2024-07 (credit-services operations: 5 Cs, CASA, promissory notes, DOSRI, TILA, monthly board delinquency reports), CDA MC 2026-02 (risk-based supervision of lending coops; annual report pack), CDA MC 2015-07 (multipurpose registration).
- Carry-over analysis: `../references/philippine-digital-lending/docs/Project-Discovery-and-Requirements.md` §3–§4, `../references/philippine-digital-lending/docs/Decision-Log.md` (D-01…D-22 lineage) — ported, not copied.

*End of document. Approval record: to be completed at the design approval gate (approver, date, version) before production coding.*
