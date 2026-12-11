# Brief — Admin Demo Portal (Philippine Lending Marketplace)

**Date:** 2026-12-06  
**Version:** Draft v1.0  
**Status:** Pending approval (waiting for user confirmation)

## Requester
- **Who:** Jay-R (user)
- **Why:** Needs an admin-facing demo portal so staff/admins can walk through the full lending marketplace flow without touching real accounts or money. The goal is a *demo* (no production deployment) that shows the system works end‑to‑end.

## Platform resolution (per §04 Web & UX Standard §7)
- **Both** — a **web application** served over HTTP (pages rendered server‑side, e.g., `index.html` + `main.tsx`) **plus** a **phone‑framed mobile demo** built for iOS/Android (like the existing `prototypes/mobile-demo/index.html`). No build step for the mobile side; the web side is plain HTML/CSS/JS.

## Scope
- **Role definitions**
  - Admin (staff) – manages users, approvals, pricing versions, entity licenses.
  - Borrower – registers, applies for cash loan or items.
  - Lender – registers, browses listings, funds one.
  - Entity (KYC) – verify/reject applicants.
  - Maker / Checker – loan maker vs. checker (disbursement).
  - Provider – simulated payment verification.
  - Collections – template‑bound activity cases.
  - Complaints – acknowledge / suspend / resolve.
  - Privacy – request & breach notification.
  - Reports – CSV download.
- **Must‑have screens** (all from README):
  1. Borrower registration → OTP → cash loan or item pick.
  2. Lender registration → browse listings → fund.
  3. Loan booking + disbursement confirmation (maker ≠ checker).
  4. Payments verification (simulated provider).
  5. Collections case handling.
  6. Complaint actions (acknowledge / suspend / resolve).
  7. Privacy request + breach steps.
  8. Reports (CSV download).
  9. Entity / license display.
  10. Approval‑limit check & pricing product/version management (create draft → activate).
  11. Entity‑scoped user suspension/reactivation.
- **Nice‑to‑have**: dead‑ends shown intentionally (expired offer, rejected doc, fully funded listing, wrong OTP).

## Flows to demonstrate (working, 3–5)
1. **Try borrower** – register → OTP → apply for cash loan or pick an item.
2. **Try lender** – register as lender → browse listings → fund one.
3. **Loan booking & disbursement** – maker ≠ checker, confirmation screen.
4. **Payments verification** – simulated provider status.
5. **Collections case** – template‑bound activity.
6. **Complaint lifecycle** – acknowledge, suspend, resolve.
7. **Privacy request & breach notification**.
8. **Reports** – generate CSV download.
9. **Entity & KYC** – verify/reject queue.
10. **Pricing / version management** – draft & activate product versions.

## Visual identity (chosen: admin‑web brand palette)
- Gold accent `#c19a2e`
- Warm neutrals `#f8f2e4` (paper background)
- Ink/dark `#2b1b16`
- Deep red `#8f1d22` (primary action)
- Amber `#c19a2e` (secondary highlights)
- Good green `#1c6b4a` (success states)
- Card layout, rounded corners (`14px`), subtle borders, touch targets ≥44 × 44 px, body text ≥16 px.

## Views included (order of appearance)
- Top bar (brand + quick links)
- Dashboard counts (active borrowers, lenders, pending loans, etc.)
- Applications queue (frozen disclosure detail)
- KYC verify/reject queue
- Loans booking + disbursement
- Payments verification
- Collections cases
- Complaints panel
- Privacy & breach section
- Reports / CSV download
- Entity / license display
- Pricing / version management
- User administration (suspend/reactivate)

## Sample data plan
- Language: English, professional tone.
- Tone: calm, exact, accountable (matches "calm, exact, accountable" paper‑ledger world).
- Placeholder accounts: `admin@example.com` / `Admin123!` (sandbox seed from existing API). Borrower/lender names, IDs, and amounts are **SAMPLE placeholders** — no real money or personal data.
- Rates, fees, and amounts all labeled `SAMPLE`.

## Delivery & quality checks
- **Mobile first**: viewport 360–390 px phone width; single‑pane navigation on mobile list/detail views; resized to phone before 768 px.
- **Touch targets**: ≥44 × 44 px; inputs ≥48 px height.
- **Unslop**: run `https://github.com/heydamir/unslop` after first working version; keep credit to Damir Sokolovsky (CC BY 4.0); report direction per pass.
- **Error page**: self‑contained `404.html`, no external calls, `noindex`.
- **No secrets**: environment variables listed by name only; no tokens/passcodes in docs.
- **Build**: esbuild‑wasm path used (native binaries blocked on this machine); dev server small Node proxy.
- **Infrastructure**: no DNS/proxy changes; same domain as existing `apps/admin-web` unless otherwise noted.

## Approval record
- **Decision-maker:** Jay-R
- **Date approved:** 2026-12-07 (confirmed in chat)
- **Version approved:** v1.0 (this brief)
- **Delivery:** `prototypes/admin-portal/` — responsive web portal (usable at 360 px and desktop).

---
*This brief was drafted per Web & UX Standard §07 (demos & prototypes require an approved brief) and Planning Standard §01 (work breakdown structure).*
