# Placeholder Lending (SAMPLE) — Mobile Prototype Demo

Phone-framed borrower prototype built to `docs/Mobile-Prototype-Brief.md` v1.0
(owner-approved 2026-12-06). Static HTML/CSS/JS — no build step, no backend,
no network calls, no real accounts, payments, providers, or personal data.

**This is not a real offer and not the production app.** Every price, rate, and
fee on screen is a labeled SAMPLE placeholder. Real values need owner decision
and counsel/accountant confirmation (Decision-Log D-06/D-07) before production.

## Open it

Open `index.html` in a browser (double-click works), or serve the project:

```powershell
python -m http.server 8000
# then open http://localhost:8000/philippine-digital-lending/prototypes/mobile-borrower-demo/
```

It opens on the phone-framed Home screen. Demo answers save only in that
browser's local storage under one demo key; **Reset demo data** (Support tab)
clears them.

## Walkthrough (5 simulated flows)

1. **Enter:** Home → Create sample account → simulated OTP (demo code `123456`,
   shown on screen only because this is a demo) → profile. Wrong OTP shows the
   retry dead-end.
2. **Check cost:** Products → product detail → calculator. The full breakdown
   (principal, sample interest, sample fee, **total payable**) is shown before
   applying. Check: ₱10,000 / 6 months Salary sample = ₱1,200 interest +
   ₱100 fee = **₱11,300 total**, ~₱1,883.33/month, last payment ₱1,883.35.
3. **Apply:** loan details → documents checklist → review with acknowledgement
   → tracking. Identity screen shows a rejected-document re-upload path.
4. **Accept offer:** tracking demo button simulates staff issuing the offer →
   schedule + total → tick acknowledgement → accept creates the sample loan.
   Decline and expire paths are also shown.
5. **Pay & support:** simulated payment instructions → screenshot attachment
   (explicitly *not* proof of payment) → simulated verified payment posts,
   installment marked Paid, receipt in history. Notifications and a demo
   support ticket (with FAQs) are in the bottom tabs.

Simulated (fake, labeled): accounts, OTP/SMS, KYC verification, credit checks,
disbursement, payments/webhooks, notifications. Staff actions appear only as
clearly labeled "Demo control" buttons — there is no admin app in this demo.

## Sample values used (prototype only, Brief §9 defaults)

| Sample product | Amount | Term | Sample interest | Sample fee |
|---|---|---|---|---|
| Salary Loan | ₱5,000–₱50,000 | 3–12 months | Flat 2.00%/month | 1.00% |
| Small Business Loan | ₱10,000–₱100,000 | 3–24 months | Flat 2.50%/month | 1.00% |

Brand is the placeholder "Placeholder Lending (SAMPLE)" with the provisional
palette from Architecture §2.3 until brand inputs arrive (D-04). Borrower is
the fictional "Maria Dela Cruz". Currency ₱, dates `DD MMM YYYY`, Asia/Manila
display dates from the viewer's device clock in this demo.

## Checks performed (2026-12-06)

- `node --check app.js` — syntax OK.
- In-browser walkthrough of all 5 flows above, including wrong-state dead-ends,
  offer schedule sums, partial/payment allocation, screenshot-not-proof notice,
  notifications badge, and support ticket display.
- No `fetch`/XHR calls, no secrets, no emoji in UI (SVG icons only),
  labels matched to inputs, touch targets ≥48px, inputs 16px, one filled
  primary button per screen, progress shown on multi-step flows.
- Unslop: first working version was rendered and screenshotted; light audit
  fixes applied (hidden-attribute CSS override, rejected-notice state, single
  filled Home primary, FAQ disclosure cue, tighter hero/banner). Direction:
  calm, plain-language ledger trust — deep-green anchor on warm paper, tabular
  ₱ figures, total payable as the one highlighted number.

## What this demo does not approve

Production pricing, eligibility, providers (payments/SMS/storage), hosting,
cooperative scope (deferred — SEC lending company first per revised D-01),
or any production code structure. Production still goes through the M2/M3
sign-off → M4 → M5 gate in `docs/Development-Backlog-and-WBS.md`.
