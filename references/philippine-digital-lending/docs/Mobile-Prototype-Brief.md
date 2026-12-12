# Philippine Digital Lending — Mobile Prototype Brief

**Version:** 1.0
**Date:** 2026-12-06
**Status:** Approved by owner in chat 2026-12-06 (“Approved brief v1.0”) — demo may be built to this brief (Web & UX v1.2 §7)
**Standards read:** Index v1.7, Planning v1.0, Design & Architecture v1.2,
Coding v1.0, Web & UX v1.2 (§7), Documentation v1.0,
Permissions & Security v1.1, File Naming v1.0
**Changelog v1.0:** First issue, from owner answers 2026-12-06: continue
`philippine-digital-lending/`; SEC lending company first; mobile app first;
prototype demo first.

## 1. Who asked, why, and what already exists

- **Asked by:** Business Owner (product owner), 2026-12-06 — help design and
  develop a production-oriented digital lending platform for the Philippine market.
- **Why a prototype first:** validate the borrower mobile journey and total-cost
  disclosure before production build (M5+). A prototype is **not** the production
  system, holds no real personal/financial data, and moves no money.
- **Similar demo already exists — not reused as the base:** `lending-app/`
  (Northbridge) is a working generic prototype, but USD-priced, single-entity,
  in-memory demo store, non-Philippine names/copy. It stays untouched; only its
  lessons (calculator, status guards, audit) inform this brief. Canonical project
  remains `philippine-digital-lending/` (design docs v1.2, no code yet).
- **Research / usual workflow source:** repo documents only — Discovery §2–§4
  (risks R1–R11: SEC authority, RA 3765 disclosure, RA 11765 conduct, RA 10173
  privacy) and Architecture §2.1–§2.2 (screen inventory, borrower → offer →
  pay flows with dead-ends). Counsel must still confirm current rules (D-13);
  this brief makes no legal claim.

## 2. Platform (resolved — “app” ambiguity removed)

- **Mobile app prototype, shown phone-framed in a browser** (demo has no app-store
  build step and no backend). Opens on the phone-framed borrower home view.
- One SEC lending-company borrower experience. Cooperative screens, borrower web,
  and admin web are **out of this demo** (see §7).

## 3. Change this brief depends on (needs your yes below)

Owner answer 2026-12-06 **reverses D-01** (both entities together → **SEC lending
company first**) and pulls mobile ahead of web. Impact if approved: cooperative
becomes a deferred later phase, the launch gate initially needs SEC readiness only
(CDA readiness required only when the cooperative phase is approved), and
`Decision-Log.md`, `System-Design-and-Architecture.md`,
`Development-Backlog-and-WBS.md`, `Project-Discovery-and-Requirements.md`, and
`Database-Design.md` are reissued as v1.3 recording the reversal — **before**
production coding. The shared-person record (D-02) design stays in the database
design, but cross-entity linking is not built or demoed in this SEC-first slice.
Until you approve this brief, the v1.2 documents stand unchanged.

## 4. Flows to show working (simulated, 5)

1. **Enter:** home → register → simulated OTP → complete profile (draft saves).
2. **Check cost:** eligible product list → calculator showing principal, fees,
   interest and **total payable** before applying (RA 3765-style disclosure;
   preview labeled “estimate / sample”, never a real offer).
3. **Apply:** application form → document checklist/upload placeholder with
   status → submit → track status in plain language (with a rejected-document
   re-upload dead-end shown).
4. **Accept offer:** offer review (full schedule + total) → accept/decline →
   accepted state recorded in the demo (no real agreement/e-signature).
5. **Pay & support:** simulated payment instructions → “screenshot is not proof”
   notice → simulated paid/receipt + history; notifications inbox and a support
   ticket. Dead-ends visible: expired offer, wrong OTP retries, empty states.

## 5. Screens

- **Must-have (phone-framed):** Home (opens first), Register/OTP/Login, Profile,
  Identity/documents status, Product list + detail, Calculator, Application
  (2 steps + review), Tracking, Offer review/accept, My Loans + schedule,
  Pay (simulated), Payment history/receipt, Notifications, Support.
- **Nice-to-have if time stays small:** password recovery screen, FAQ list.
- **Simulated (fake but labeled):** accounts, OTP, KYC verification, credit
  check, disbursement, payments/webhooks, notifications delivery. No real
  provider, SMS, email, storage, or database is connected.

## 6. Visual identity and sample data

- **Visual:** Architecture §2.3 provisional neutral default (deep green/blue
  anchor, warm neutrals, one filled primary button per screen, Lucide SVG icons
  — never emojis, tabular ₱ figures, `DD MMM YYYY`, Asia/Manila). No brand/logo
  supplied yet (D-04 open), so the SEC entity name in the demo is a clearly
  labeled placeholder, not a legal trade name.
- **Sample data:** fictional Filipino borrower(s); amounts in ₱.
  **All rates, fees, amounts, and terms are SAMPLE placeholders for the demo
  only** and are watermarked/labeled as such on screen — no production pricing
  is invented or implied (Decision-Log rule). The owner confirms or replaces the
  sample rate/fee/term values at brief approval (Open Q1).
- **Language/tone:** simple English, plain words for fees and due dates
  (Tagalog toggle is out of scope until D-12 is decided).

## 7. Out of scope for this demo

Cooperative membership/loans; admin/staff screens; borrower web portal; real
login, OTP, KYC verification, credit bureau/checks; real GCash/Maya/bank/branch
payments or disbursement; e-signature; collections harassment workflows of any
kind; contact-list access (never — prohibited by design); production backend,
database, or app-store build.

## 8. Delivery and checks

- Deliverable: static phone-framed demo folder under this project (new folder
  created only after approval), opening on Home; no secrets, no real data.
- Checks: usable at 360px width, touch targets ≥44px, one primary action per
  screen, progress shown on multi-step flows (Web & UX Part B); unslop pass
  after first working version and before delivery, direction shown to owner first.
- Production build still follows the M2/M3 sign-off → M4 → M5 gate in the plan;
  this demo does not approve production pricing, providers, or hosting.

## 9. Assumptions and open questions

**Assumptions (correct me at approval):** D-03 still stands (owner + AI solo);
D-02 design retained for later phases; sample-data and “no invented pricing”
rules unchanged; simple English for the demo.

**Open questions — defaults used (owner approved v1.0 without specifying values,
2026-12-06; correct any default and it is a brief change):**
- **Q1 (sample values):** prototype-only SAMPLE products — Salary Loan
  ₱5,000–₱50,000, 3–12 months, SAMPLE flat 2.00%/month + SAMPLE 1.00% fee;
  Small Business Loan ₱10,000–₱100,000, 3–24 months, SAMPLE flat 2.50%/month +
  SAMPLE 1.00% fee. Labeled SAMPLE on every pricing screen; not real offers.
- **Q2 (brand):** “Placeholder Lending (SAMPLE)” with the provisional palette
  until D-04 brand inputs are supplied.
- **Q3 (people):** fictional sample borrower “Maria Dela Cruz” — no exclusions given.

## 10. Approval record

| Item | Value |
|---|---|
| Approver | Business Owner (in chat) |
| Date approved | 2026-12-06 (“Approved brief v1.0”); Q1–Q3 defaults recorded in §9 above |
| Version approved | Mobile-Prototype-Brief v1.0 |
| Effect of approval | Demo may be built to §4–§8; D-01 reversal recorded as v1.3 document updates before production coding. Any change to platform/views/flows needs a new brief approval. |
