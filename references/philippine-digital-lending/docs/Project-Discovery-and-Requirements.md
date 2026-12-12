# Philippine Digital Lending Platform — Project Discovery and Requirements

**Version:** 1.1
**Date:** 2026-12-06
**Status:** Owner-approved with corrections (2026-12-06) — Phase 1 of 15; see §4.1 for the decisions and their risk impact
**Changelog v1.1:** Owner decisions recorded: both entities launch together; one shared person record; solo owner + AI build team.
**Approval:** Owner approved v1.0 with corrections 2026-12-06 (Decision-Log D-01/D-02/D-03). Approver: Business Owner. Date: 2026-12-06. Versions approved: v1.0 set; v1.1 corrections for confirmation at M2 gate.

> In simple terms: this document checks what you asked for, lists what is
> still missing, and names the legal and money risks. Nothing here is legal
> advice, and no interest rate, fee, or limit is invented. Values marked
> **Owner to decide** need your (and where noted, counsel's or the
> accountant's) signed decision before they are built.

---

## 1. What this project is, in one paragraph

One computer system shared by two separate businesses: (1) a lending company
authorized by the SEC, which may lend to the public under its rules, and
(2) a multipurpose cooperative regulated by the CDA, which lends mainly to
its own members under different rules. They share the software, but **not**
their money, records, staff permissions, or loan rules. A borrower of the
lending company and a member-borrower of the cooperative must never be mixed
up, and the cooperative must not act like a public lending company.

## 2. What you already specified well

- Four connected systems: mobile app (borrower), borrower web portal, admin
  dashboard, and one backend. Technology choices are sensible and mainstream
  (see the architecture document).
- Five loan products, all configurable per product — amounts, rate, method,
  term, frequency, fees, documents, approval steps. Correct approach: the
  software holds the rules; you set the values.
- A clear loan journey, from registration through disbursement to closure,
  including acceptance of the loan offer before money is released.
- Separation of duties: nobody approves their own loan; cashiers cannot edit
  posted entries; auditors are read-only; staff cannot cross into the other
  entity's records.
- Money rules: decimal arithmetic, no editing posted records, full
  amortization schedule and total payable shown before the borrower accepts.
- Payment rules: a screenshot is never proof; webhooks must be verified and
  duplicates blocked; sandbox first; no hard-coded credentials.
- Privacy and security baseline, and "no contact-list harvesting" — exactly
  right for Philippine lending.

## 3. Missing business requirements (owner decisions needed)

Nothing below blocks Phase 1 analysis, but each item must be answered before
the phase that builds it. They are collected, with options and a
recommendation, in `Decision-Log.md`.

### 3.1 The two entities

1. Legal names, trade names, and app branding for each entity — they must look
   legally distinct to borrowers and regulators. **Owner to decide.**
2. Common ownership/relationship between the two entities, if any, and who may
   see whose data. **Decided 2026-12-06 (D-02): one shared person identity
   record, with all borrower/financial data kept per entity** (see §4.1).
   This makes the formal data-sharing arrangement and borrower consent a
   **blocking legal task before M6**, not a later nicety. **Owner + counsel.**
3. Which entity launches first, and whether mobile/web launch with one or both
   entities enabled. **Decided 2026-12-06 (D-01): both entities launch
   together.** Impact: the launch gate now needs readiness under both the SEC
   and CDA regimes before go-live (see §4.1) — this removes the option of
   learning on one entity first, so legal review (D-13) moves earlier.

### 3.2 Loan products and pricing policy (no values invented)

4. For each product: allowed interest method (flat or diminishing), rate basis,
   amount range, term range, payment frequency, processing/other fees, and
   whether late charges are charged at all. **Owner, with counsel checking
   what the law permits for each entity.**
5. Early-settlement rebate method (how much interest is forgiven when a borrower
   pays everything early) — flat-rate loans are where borrowers feel cheated
   if this is unfair or unexplained. **Owner + accountant.**
6. Payment allocation order when a payment is less than the full installment
   (for example: fees first, then interest, then principal — or oldest
   installment first). This single rule changes balances everywhere.
   **Owner + accountant.**
7. Grace period, late-charge basis, maximum concurrent loans per borrower,
   refinancing/top-up/restructuring rules, and write-off authority and timing.
   **Owner.**
8. Approval limits per role (who may approve up to how much), and whether a
   minimum number of approvers is required for larger loans. **Owner.**

### 3.3 Who may borrow, and how we check them

9. Eligibility per borrower type: salaried (minimum tenure/income proof),
   self-employed, small business, cooperative member. What documents prove
   each one? **Owner.**
10. Cooperative membership rules: who may join, share capital required,
    membership approval process, and confirmation that cooperative loans go to
    members only (as the CDA regime requires). **Owner + counsel.**
11. Whether a credit bureau / Credit Information Corporation check will be
    used, and how a borrower who is declined automatically is told why and how
    to appeal. **Owner + counsel.**
12. Accepted government IDs, whether selfie/liveness verification is bought
    from a vendor or reviewed manually, and duplicate-account matching rules
    (same mobile, same ID, same face). **Owner.**
13. Product-specific borrower restrictions (for example, cooperative products
    visible only to verified members — the system must enforce this, not hope
    borrowers follow it). **Owner — recommended as a hard system rule.**

### 3.4 Money movement

14. Payment providers: direct GCash/Maya integration usually requires
    eligibility and contracts; an aggregator may be faster. Which routes for
    collection and for disbursement (bank, e-wallet, branch cash), including
    cutoff times and fees passed to whom. **Owner — research before build.**
15. Branch cash handling: cashier float limits, dual control for large cash,
    end-of-day reconciliation responsibility. **Owner + accountant.**
16. Accounting: is the general ledger built into this system, or does it feed
    an existing accounting system (which one)? Chart of accounts ownership,
    journal posting timing, and tax treatment (for example withholding and
    documentary taxes) are the accountant's to specify. **Accountant decides,
    system supports.**

### 3.5 Operations and support

17. Branch list and structure at launch, staff roles actually to be hired,
    team size for the build (needed to plan estimates). **Owner.**
18. Collection escalation practices that are lawful and humane: reminder
    timing/channels, delinquency buckets, field-visit rules. Contacting a
    borrower's contacts/employer to shame payment is prohibited — staff
    training and system design must both reflect this. **Owner + counsel.**
19. Complaint handling pledge: response times and escalation consistent with
    current SEC/NPC complaint rules (Complaints channel is already in scope).
    **Owner + counsel.**
20. Language and support hours: simple English, Tagalog, or both? Support
    ticket response targets. **Owner.**

### 3.6 Privacy, retention, and non-functional needs

21. Privacy notice text, consent scopes (seeing a bureau report vs. marketing
    messages must be separate consents), Data Protection Officer appointment,
    and data-breach response owner. **Owner + counsel (DPO).**
22. How long each record type is kept (loan files, KYC documents, audit logs)
    and how deletion/archiving happens after settlement. **Owner + counsel.**
23. Expected volume in year 1 (borrowers, applications/day, branches) — needed
    to size hosting. Backup/recovery targets (how much data loss and downtime
    is acceptable). **Owner.**
24. Hosting country/region and budget — affects cost and where personal data
    sits. **Owner to decide.**
25. App-store readiness: Google Play and Apple require financial-services
    declarations for lending apps; the legal entity behind each listing must
    match the licensed entity. Allow time for this. **Owner + counsel.**

## 4. Regulatory and financial risks

This is a risk list for planning, not legal advice. Philippine counsel must
confirm the current rules before launch; circulars change.

| # | Risk | Why it matters | How the design answers it |
|---|---|---|---|
| R1 | Lending outside licensed authority — e.g., cooperative lending to non-members, or the lending company operating online without meeting SEC online-lending rules | Fines, closure, personal liability; this is the single biggest legal risk in the project | `entity_id` on every record; cooperative products visible/bookable only for eligible members; per-entity configuration; legal review gate before launch |
| R2 | Misleading loan disclosure (RA 3765, Truth in Lending Act) — borrower not shown total cost, effective rate, fees before accepting | Loans can be challenged; SEC enforcement; reputational damage | Server-computed schedule + total payable + fee breakdown shown on the offer screen; borrower acceptance recorded with timestamp; product terms versioned and frozen per loan |
| R3 | Online lending conduct rules (RA 11765 and SEC rules) — hidden charges, harassment, contact-list shaming | Heavy penalties, app-store removal, criminal complaints | No contact harvesting anywhere in the design; collections workflows limited to lawful channels; complaints module with audit trail |
| R4 | Data Privacy Act (RA 10173) breach — government IDs, income docs, and selfies are high-value targets | NPC penalties, 72-hour breach notification duties, loss of trust | Private document storage with short-lived access links; encryption in transit/at rest; masked logs; role-based access + audit; breach-response plan (Decision to appoint DPO) |
| R5 | Wrong interest math — flat vs. diminishing confusion, rounding drift, early-settlement disputes | Every loan is wrong the same way; direct financial loss and borrower complaints | One server-side computation engine using decimal arithmetic; independent tests; last-installment rounding rule documented; accountant sign-off on formulas |
| R6 | Double-posted or fake payments — duplicate webhooks, screenshot fraud, cashier edits | Borrower balance wrong; money attributed twice; fraud | Idempotency keys + provider reference uniqueness; payment only "successful" on verified webhook or authorized manual verification; posted entries immutable, corrections by reversal only |
| R7 | Money released before agreement — disbursement before borrower accepts terms, or to the wrong account | Unenforceable loan; loss | Workflow gate: Offer Issued → Accepted → For Disbursement → Disbursed, each step role-checked and audited; disbursement confirmation tied to provider reference |
| R8 | Entities' money mixed — shared ledger or cross-entity access | Both regulators require separate books; commingling is a serious violation | Separate ledgers per entity; journal entries always carry `entity_id`; staff entity-scoping enforced in backend; auditors read-only per entity |
| R9 | Insider fraud — loan officer approves own loan, ghost borrowers, cashier skimming | Direct losses; hard to detect without trails | Separation of duties in roles; approval limits; append-only audit log; cashier cannot modify posted transactions; disbursement only by authorized role |
| R10 | Vendor lock-in / sandbox surprises — payment provider limits, fees, or payout rules differ in production | Payments or disbursements stop at launch | Adapter interface per provider (swap without rewriting); sandbox testing phase; no provider assumed eligible until researched and contracted |
| R11 | Scope explosion — 25 admin modules plus 4 apps is a large program, not a small build | Running out of time/money, half-finished quality everywhere | Phased backlog with a launchable core first (see Backlog doc); each phase has a sign-off gate; non-core modules deferred explicitly |

### 4.1 Owner decisions of 2026-12-06 and how they change the risks

These are recorded as your decisions (Decision-Log D-01/D-02/D-03); the
mitigations below are now built into the other documents, not optional:

1. **Both entities launch together (D-01).** R1 grows: go-live needs SEC and
   CDA readiness at the same time, and the slower regulator sets the launch
   date. Mitigation: counsel engaged from M2 (D-13), and the M15 gate requires
   both sign-offs — the plan never launches one entity "while waiting" unless
   you change this decision in writing.
2. **One shared person record (D-02).** R4/R8 grow if handled loosely: a shared
   identity record across two legal entities needs a counsel-confirmed lawful
   basis and borrower consent (D-14) **before M6**, and the system defaults to
   zero cross-entity loan visibility. Mitigation: minimal identity data only in
   `persons`; staff reach a person only through their own entity's borrower
   link; integration tests must prove the wall holds (Database-Design §4, §6).
3. **Solo owner + AI build (D-03).** Schedule risk grows: work is sequential,
   so elapsed time exceeds effort-hour sums, and review bottlenecks sit with
   you. Mitigation: per-phase sign-offs stay small and frequent; no phase
   silently expands — changes enter via the decision/change process.

**Bottom line:** the technology risks are manageable. The top risks are legal
(R1–R3) and money-math (R5–R8). The plan therefore puts legal confirmation and
accountant-confirmed formulas as gates before real money moves.

## 5. Out of scope for now (explicitly)

- Any production interest rate, fee, or eligibility value (until approved).
- Credit-bureau integration, automated credit scoring model training, and
  e-signatures with a specific vendor — each is a later, separate decision.
- Migrating existing borrowers/books from a current system (not yet discussed;
  if needed, it becomes its own planned task with reconciliation checks).
- BSP-regulated activities (e-money, banking) — this platform must not drift
  into holding wallet balances; it pays out and collects via partners.

## 6. Success looks like (Phase 1 only)

You can read this set of documents in plain language, answer the decisions in
`Decision-Log.md`, and approve (or correct) the architecture and backlog. Only
then does coding start — per the approval gate in the Planning Standard.
