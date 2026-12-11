# Philippine Lending Marketplace — Admin Portal Brief

**Version:** 1.0
**Date:** 2026-12-06
**Status:** Approved by owner in chat 2026-12-06 (brief v1.0 defaults) — portal demo may be built to this brief (Web & UX v1.2 §7)
**Standards read:** Index v1.7, Planning v1.0, Design & Architecture v1.2, Coding v1.0,
Web & UX v1.2 (§7), Documentation v1.0, Permissions & Security v1.1, File Naming v1.0.
**Changelog v1.0:** First issue, from owner request 2026-12-06 ("make an admin portal for
this mobile app"). Admin/staff web was explicitly out of scope in Mobile-Prototype-Brief
v1.0 §6; this brief proposes adding it as a separate simulated demo.

## 1. Who asked, why, and what already exists

- **Asked by:** Business Owner, 2026-12-06 — "make an admin portal for this mobile app."
- **Why now:** the mobile demo validates borrower/lender journeys, but every production
  journey depends on staff acting well: reviewing applications and KYC, moderating
  listings, reconciling payments, handling complaints, and meeting regulator timers.
  The Regulatory Design (`Regulatory-Design-and-Compliance.md` §4, §7, §9) already defines
  these admin modules and the access matrix; this demo makes them tangible and testable.
- **What exists:** `prototypes/mobile-demo/` — borrower + lender phone-framed demo, no
  staff screens. Nothing similar exists yet; this is a new, separate static folder. No
  production backend exists for it to connect to.
- **Workflow sources:** Regulatory Design §7.1–§7.8 (entity registry, pricing/disclosure
  engine, affordability, privacy center, collections guardrails, FCPAM complaints,
  cooperative module) and §9 access matrix (Credit staff, Compliance Officer, DPO, MLRO,
  Approval/CASA). Usual lending-ops pattern: dashboard → queue → record detail →
  decision with reason → audit trail.

## 2. Platform (proposed — "portal" ambiguity resolved by this default)

- **Desktop-first responsive web portal demo** in a new static folder
  `prototypes/admin-portal/` (no build step, no backend). Opens on the Dashboard.
  Data-heavy back-office screens are desktop-first per Design Standard §1 but must remain
  fully usable stacked at 360px (Web & UX Part A).
- Open question Q1 lets the owner change this to phone-framed screens inside the existing
  mobile demo instead — the flows below work either way, the frame differs.

## 3. Flows to show working (simulated, 5)

1. **Review a loan:** Dashboard → Applications queue (filter by status) → open record
   (affordability summary, frozen disclosure, documents) → Approve or Reject with reason
   → status and counts update, decision written to the demo audit trail.
2. **Verify identity documents:** KYC queue → open a document set → Verify or Reject
   (re-upload loop mirrors the borrower demo) → borrower-visible status concept shown.
3. **Moderate the marketplace:** Listings & Catalog → approve/suspend a lender listing
   or edit item stock → suspended listings show as not fundable.
4. **Handle a complaint (FCPAM):** Complaints queue → acknowledge (2-business-day timer)
   → set disputed-charge suspension → resolve (30-calendar-day timer) → registry entry
   complete for reporting.
5. **Reconcile payments:** Payments table → verified provider results vs. pending →
   flag a screenshot-only claim as *not proof* → mark verified (simulated) or escalate.
   A demo **role switcher** (Loan Officer / Compliance Officer / DPO / Admin) shows how
   visible queues change with permissions, simplified from the §9 access matrix.

## 4. Screens

- **Must-have:** Dashboard (KPIs, pending queues, delinquency aging, timer warnings) ·
  Applications queue + record detail · KYC documents queue · Listings & item catalog ·
  Payments · Complaints · Privacy (data-subject requests + breach incident with 72-hour
  clock) · Reports (complaint statistics + aging, client-generated CSV download) ·
  Settings (entity/license display, MC 14 ceilings read-only, pricing version list) ·
  Users (borrowers & lenders, simple list with status).
- **Nice-to-have:** Collections list (borrower-only, template-bound — no dialer, no
  contact features), Audit log viewer, Cooperative nav placeholder marked "Deferred".
- **Simulated (labeled):** login/roles, all records and counts, approvals, disbursement
  readiness, provider verification, CSV contents, timers. No real staff accounts, no
  backend, no database, no real money movement.

## 5. Visual identity and sample data

- **Visual:** the approved Brief v1.1 **red and gold** system, extended to desktop:
  deep red anchor, gold accent, warm ivory neutrals, Inter/system sans, tabular ₱
  figures, `DD MMM YYYY`, Asia/Manila, inline SVG icons (never emojis), one filled
  primary action per panel/screen, status always icon + text (never color alone).
- **Sample data:** fictional Filipino staff/borrowers/lenders; ₱ amounts; application
  names continue the mobile demo's story where sensible (e.g., Maria Dela Cruz's
  application appears in the queue). **Everything is SAMPLE**, labeled in the portal
  header; MC 14 ceilings shown read-only are the real published values, labeled as
  regulatory reference, not product pricing.

## 6. Out of scope for this demo

Real authentication/RBAC enforcement; backend, database or API; real disbursement,
payouts or payment-provider integration; cooperative module build (placeholder only);
any collections tooling beyond a lawful-contact list view (no contact-list access, no
shaming or dialer features — prohibited by design); production hosting or deployment.

## 7. Delivery and checks

- Deliverable: static folder `prototypes/admin-portal/` opening on Dashboard; reset
  button; no secrets, no real data.
- Checks: rendered screenshots at desktop and 360px; tables usable (scroll inside their
  container on mobile, no page horizontal scroll); touch targets ≥44px; keyboard focus
  visible; queue actions update counts visibly (Web & UX Part B). Unslop pass after the
  first working version and again before delivery, direction shown to owner first.
- Production admin (real auth, entity scoping, audit enforcement) follows the regulatory
  design gates — this demo approves no production security posture.

## 8. Assumptions and open questions

**Assumptions (correct at approval):** SEC entity only in this demo (cooperative is a
deferred-phase placeholder, per Regulatory Design §2.1); red/gold v1.1 palette carries
over; SAMPLE data rules unchanged; simple English.

**Open questions — defaults used; changing any is a brief change:**

- **Q1 (platform):** separate desktop-first web folder (default) vs phone-framed admin
  screens inside the mobile demo.
- **Q2 (depth):** full queue set in §4 including Privacy/Reports/Settings (default) vs a
  smaller Dashboard + Applications + KYC only.
- **Q3 (roles):** demo role switcher included to show the access matrix in action (default yes).
- **Q4 (data continuity):** sample records reuse mobile-demo names/story (default yes).

## 9. Approval record (Web & UX v1.2 §7)

| Item | Value |
|---|---|
| Approver | Business Owner (in chat) |
| Date approved | 2026-12-06 (Admin-Portal-Brief v1.0 defaults: desktop-first web folder, full queue set, role switcher, linked sample data) |
| Version approved | Admin-Portal-Brief v1.0 |
| Effect of approval | Portal demo may be built to §3–§7. Platform/module changes after approval need a revised brief. |
