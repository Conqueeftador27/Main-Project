# Philippine Lending Marketplace — Mobile Prototype Brief

**Version:** 1.1
**Date:** 2026-12-06
**Status:** Approved by owner in chat 2026-12-06 ("Approved brief v1.0"); v1.1 palette change requested by owner in chat 2026-12-06 — demo may be built to this brief (Web & UX v1.2 §7)
**Standards read:** Index v1.7, Planning v1.0, Design & Architecture v1.2, Coding v1.0,
Web & UX v1.2 (§7), Documentation v1.0, Permissions & Security v1.1, File Naming v1.0.
**Changelog v1.1:** Visual identity only — palette changed from deep green/blue anchor to
**red and gold** (deep red anchor, gold accent, warm ivory neutrals) at owner's request
2026-12-06. Flows, screens and scope unchanged; demo rebuilt to match (§7).
**Changelog v1.0:** First issue for the new separate project. Scope expanded beyond the
approved brief of `../references/philippine-digital-lending/` per owner decisions of 2026-12-06:
lender side (P2P cash funding + item marketplace) and item installment products added.

## 1. Who asked, why, and what already exists

- **Asked by:** Business Owner (product owner), 2026-12-06 — "help design and develop a
  production-oriented Digital Lending for the Philippine market. borrowers and lenders can
  apply for a cash loan or electronics, gadgets, appliances to lend."
- **Why a prototype first:** validate both sides (borrower and lender) and both product
  families (cash loans and item installment loans) plus total-cost disclosure before any
  production build. A prototype is **not** the production system: it holds no real
  personal or financial data and moves no money.
- **Similar demos exist — not reused as bases:**
  - `../references/lending-app/` (Northbridge) — finished generic USD prototype, untouched; only its
    lessons inform this brief (calculator, status guards, audit trail).
  - `../references/philippine-digital-lending/` — previous canonical project (SEC lending company
    only, borrower side, cash loans). Its approved Mobile-Prototype-Brief v1.0 covers a
    narrower scope. This new project supersedes that demo plan; the old project's documents
    remain valid as carry-over basis and are **not modified**.
- **Research sources:** repo documents (old Discovery §2–§4, old Architecture §2.1–§2.3)
  and the public sources below. Counsel must confirm current rules before production;
  this brief makes no legal claim.

### Research summary (public sources, checked 2026-12-06)

- **Market:** PH digital lending passed US$1B in 2025 (US$693M 2023 → US$796M 2024);
  73.5M lending-app installs in 2024 (+56% YoY); non-bank digital lenders hold ~55%
  share. (FintechNewsPH, Aug 2025 — fintechnewsph.com/ph-digital-lending-faces-crackdown-amid-growth/)
- **Regulator:** SEC — RA 9474 (lending companies, min paid-up capital ₱1M), RA 8556
  (financing companies), SEC MC 18-19 (digital lending: platform registration, EIR
  disclosure, privacy flowcharts), MC 19-19 (advertising), OLP moratorium since Nov 2021;
  unified lending ID planned. (BusinessWorld Oct 2025; Respicio & Co. commentary June 2025
  — respicio.ph/commentaries/sec-regulation-of-online-lending-apps-philippines)
- **Pricing caps:** proposed SEC circular (Nov 2025, public input until 14 Nov 2025):
  unsecured general-purpose loans ≤ ₱20,000 and ≤ 6 months — max 6%/month nominal,
  10%/month effective incl. all fees, late penalties ≤ 5%/month, total charges capped at
  the amount borrowed. BSP M-2021-074 precedent for ≤ ₱10,000 loans (6% nominal / 15%
  effective). (DOF Nov 2025; Philippine Daily Inquirer Nov 2025)
- **P2P precedent and risk:** FundKo (PH P2P marketplace) was cited by the SEC for
  unauthorized lending activity and online solicitation of investments (RA 7494). Blend.ph
  and Vidalia operate as registered lending/financing companies with lender panels.
  → A marketplace brokering individual-to-individual lending needs a counsel-approved
  structure before production (e.g., platform as matching venue with a licensed lending or
  financing company as the counterparty of record). Flagged, not decided here.
- **Item installment precedent:** appliance/gadget installment sales are common through
  store credit and financing companies; rent-to-own and installment-sale structures attract
  additional scrutiny — counsel to confirm (open question Q4).

## 2. Owner decisions (2026-12-06, recorded from chat)

| # | Question | Owner answer |
|---|---|---|
| 1 | Lender side | **Both** — individual/institutional P2P lenders fund cash loans AND an item marketplace |
| 2 | Electronics/gadgets/appliances product | **Installment loan** (owner's own words, not one of the offered options) |
| 3 | Item mechanics | **Catalog, delivered, own at end** — borrower picks an item, receives it, pays fixed installments, owns it after the term |
| 4 | Item-loan funders | **Design for both** — individual and institutional funders supported; mix decided later from evidence |
| 5 | Platform | **Mobile-first prototype** (phone-framed demo) |
| 6 | Project home | **New separate project** (`philippine-lending-marketplace/`); existing projects untouched |
| 7 | Basis | **Carry over** the old project's proven stack, money rules, and SEC-first stance |

## 3. Platform (resolved — "app" ambiguity removed)

- Mobile app prototype, shown phone-framed in a browser (no app-store build step, no
  backend). Opens on the welcome/role-select view: **I want to borrow** / **I want to lend**.
- Both roles are in demo v1 because the owner's request names both sides. If the owner
  prefers a borrower-only v1, that is a change to this brief (open question Q5).

## 4. Flows to show working (simulated, 5)

1. **Enter and onboard:** role select → register (borrower or lender) → simulated OTP →
   profile + KYC document checklist with status (draft saves). Dead-ends shown: wrong OTP
   retry limit, resuming an incomplete draft.
2. **Borrower cash loan:** product list → calculator showing principal, fees, interest,
   and **total payable** before applying (RA 3765-style disclosure; preview labeled
   "estimate / SAMPLE", never a real offer) → apply (2 steps + review) → submit → track
   status in plain language → offer review (full schedule + total) → accept or decline.
   Dead-ends: expired offer, rejected document re-upload.
3. **Borrower item loan:** browse catalog (laptops / phones / appliances categories) →
   item detail (specs, installment breakdown, total payable, own-at-end note) → apply →
   approval → simulated delivery status → payment schedule → final payment → ownership
   confirmation (simulated receipt). Dead-end: item out of stock mid-application.
4. **Lender fund and earn:** lender home (portfolio summary) → browse listings (cash loan
   requests + item funding opportunities, two tabs) → listing detail (amount, term, SAMPLE
   yield, borrower/item summary, risk label) → fund (full or partial, confirm screen) →
   earnings dashboard + simulated repayment feed → withdraw (simulated). Dead-end:
   listing fully funded while confirming.
5. **Pay and support:** simulated payment instructions → "a screenshot is never proof of
   payment" notice → simulated paid state + receipt + history → notifications inbox →
   support ticket. Empty states visible on every list.

## 5. Screens

**Must-have (phone-framed):**

- Shared: welcome/role select, register, OTP, login, profile, identity/documents status,
  notifications, support.
- Borrower: home, cash products list + detail, calculator, application (2 steps + review),
  application tracking, offer review/accept, my loans + schedule, pay (simulated),
  payment history/receipt, item catalog, item detail, item application + installment
  review, delivery tracking, ownership confirmation.
- Lender: lender home/dashboard, listings browse (cash + item tabs), listing detail,
  fund flow + confirm, portfolio + earnings, repayment feed, withdraw (simulated).

**Nice-to-have if time stays small:** password recovery, FAQ list, lender filters /
saved criteria, Tagalog hint copy on key screens.

**Simulated (fake but labeled):** accounts, OTP, KYC verification, credit/score checks,
matching and funding engine, disbursement, item inventory and delivery, payments/webhooks,
earnings accrual, withdrawals. No real provider, SMS, email, storage, or database is
connected.

## 6. Out of scope for this demo

- Production backend, database, real auth/OTP/KYC/credit-bureau checks.
- Real GCash/Maya/bank/e-wallet payments, disbursement, or withdrawals.
- Real item inventory, merchant accounts, delivery logistics, or e-commerce checkout.
- Admin/staff web (listing moderation, KYC review queues, collections) — a production
  requirement, documented in the later doc set, not in this demo.
- Cooperative phase; e-signature; collections workflows of any kind; contact-list access
  (never — prohibited by design).
- Real pricing — every rate, fee, limit, and term on screen is SAMPLE and labeled as such.

## 7. Visual identity and sample data

- **Visual:** owner-approved palette (v1.1, 2026-12-06) — **red and gold**: deep red anchor
  with gold accent on warm ivory neutrals, one filled primary button per screen; highly
  legible sans (Inter or platform system font); body ≥16px;
  money always `₱1,234.56` with tabular figures; dates `DD MMM YYYY`; Asia/Manila; Lucide
  SVG icons — never emojis; one filled primary button per screen; warnings use icon +
  text, never color alone. (Supersedes the carried-over deep green/blue default of v1.0.)
- **Brand:** none supplied yet → placeholder "Marketplace Lending (SAMPLE)", clearly
  labeled, not a legal trade name (open question Q1/Q6).
- **Sample data:** fictional Filipino borrowers and lenders; amounts in ₱. **All rates,
  fees, limits, and terms are SAMPLE placeholders for the demo only**, watermarked/labeled
  on every pricing screen — no production pricing is invented or implied:
  - Cash salary loan: ₱5,000–₱50,000, 3–12 months, SAMPLE flat 2.00%/month + SAMPLE 1.00%
    fee (carried from the old brief's approved defaults).
  - Cash small-business loan: ₱10,000–₱100,000, 3–24 months, SAMPLE flat 2.50%/month +
    SAMPLE 1.00% fee (carried).
  - Item installment (new, SAMPLE): e.g., laptop ₱35,000 / smartphone ₱20,000 /
    refrigerator ₱25,000, 6–24 months, pricing model per open question Q4 — labeled
    whichever model is chosen.
  - Lender side: SAMPLE net yields and listing rates, labeled SAMPLE.
- **Language/tone:** simple English, plain words for fees and due dates. Tagalog toggle is
  out of scope until the owner decides.

## 8. Delivery and checks

- Deliverable: static phone-framed demo folder in this project
  (`prototypes/mobile-demo/`, created only after approval), opening on welcome/role
  select; no secrets, no real data.
- Checks: usable at 360px width; touch targets ≥44px; one primary action per screen;
  multi-step flows show progress; back always does something visible; empty and dead-end
  states visible (Web & UX Part B). Unslop pass after the first working version and again
  before delivery, with the audit and direction shown to the owner first.
- Production build remains gated: after this demo, the full document set (Discovery,
  Architecture, Database-Design, WBS, Decision-Log) is reissued with the marketplace scope
  → approval gate → coding (NestJS + React + PostgreSQL + Prisma basis; Expo mobile).
  This demo approves nothing about production pricing, providers, hosting, or legal
  structure.

## 9. Assumptions and open questions

**Assumptions (correct me at approval):**

- Team: owner + AI solo (carried from the old project's D-03).
- Money rules carried over: decimal arithmetic, server-side truth in production,
  screenshot ≠ payment, posted records immutable, no contact-list harvesting.
- SEC-first regulatory stance carried over (licensed lending company as counterparty);
  cooperative deferred to a later approved phase.
- Simple English demo; placeholder brand; SAMPLE pricing defaults as listed in §7 unless
  corrected.

**Open questions — defaults used; correct any and it becomes a brief change:**

- **Q1 (name):** project folder `philippine-lending-marketplace/`; demo brand placeholder
  "Marketplace Lending (SAMPLE)". Rename before approval if you prefer another name.
- **Q2 (sample values):** the SAMPLE values in §7. Confirm or replace with your own.
- **Q3 (catalog fulfillment):** in production, who supplies the physical items — partner
  merchants/appliance stores list and fulfill; a platform-curated catalog; or individual
  lenders listing their own items? Default assumed: **partner-merchant model** (institutions
  supply items; individual lenders fund the loan side). This shapes the lender-side framing.
- **Q4 (item pricing model):** markup-baked installment price vs cash price + explicit
  interest/fees? Default assumed for the demo: **cash price + SAMPLE interest/fees shown
  separately** (most transparent, matches RA 3765-style disclosure). Accountant + counsel
  to confirm before production.
- **Q5 (both roles in v1):** the demo includes lender screens per your "both borrowers and
  lenders" answer (default yes). Say so if you want borrower-only v1 and lenders in v2.
- **Q6 (P2P legal structure):** the production marketplace needs a counsel-approved
  structure given the SEC/FundKo precedent (platform as venue + licensed counterparty).
  No demo impact; tracked as a production-gate item in the later Decision-Log.

## 10. Approval record (approval gate — Web & UX v1.2 §7)

| Item | Value |
|---|---|
| Approver | Business Owner (in chat) |
| Date approved | 2026-12-06 ("Approved brief v1.0"); Q1–Q6 defaults in §9 approved without specifying changes |
| Version approved | Mobile-Prototype-Brief v1.0 |
| Effect of approval | Demo may be built to §4–§8. Any change to platform, views, or flows needs a new brief approval. Production documents (marketplace scope) are reissued and gated separately before any code. |