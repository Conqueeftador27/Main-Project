# Launch Readiness Checklist — Philippine Lending Marketplace

**Version:** 1.0
**Date:** 2026-12-06
**Status:** Live checklist — every box is **open** until its evidence exists. Nothing here is claimed done.
**Companions:** `Decision-Log.md` (approval record, D-01…D-26) · `Regulatory-Design-and-Compliance.md` (REG-D01…D11) · `Development-Backlog-and-WBS.md` · `System-Guide.md`

> How to use: work top-to-bottom within each gate. "Evidence" means a document, credential, or command output — not an intention. Do not mark a box from memory; attach the artifact name/date in the ☐ notes column of your working copy.

---

## Gate 1 — Licensed entity & OLP registration (REG-D01, REG-D11)

- [ ] Counsel memo signed: entity structure (LC vs FC vs venue model) and lawful lender participation — **Decision D-13 / REG-D01**
- [ ] Corporation incorporated; SEC Certificate of Authority issued; paid-up capital meets MC 20 tier for the chosen type (LC ₱5M base / FC ₱15M, plus per-OLP tiers, max 5 OLPs)
- [ ] Brand/OLP name chosen with the **60-month lock-in** understood (owner Decision D-01) and registered as trade name
- [ ] OLP disclosed/recorded with the SEC (app name, domains, store links); corporate name + SEC reg. no. + CA no. rendered in-app from the entity registry (code ready — values pending)
- [ ] Business plan / projections filed as the current SEC rules require (counsel confirms consolidated text, REG-D05)

## Gate 2 — People & accountability

- [ ] DPO appointed (named person, dedicated mailbox) — REG-D10
- [ ] MLRO appointed; AML/CFT program approved (REG-D08 / D-18)
- [ ] Compliance Officer named as owner of SEC reporting calendars (complaint stats, OLP changes)
- [ ] Accountant engaged: chart of accounts / GL decision, tax treatment, receipt numbering (D-21)
- [ ] Support staffing meets FCPAM timers (ack ≤2 business days, resolve ≤30 calendar days — D-12)

## Gate 3 — Product & pricing legality (REG-D02/D03/D04)

- [ ] Interest method decided in writing (outstanding-balance vs flat) with accountant worked examples as engine oracle tests (D-06/D-07)
- [ ] Real product sheets signed: amount/term ranges, rates, fees, late charges, MC 14 coverage choices per product
- [ ] Cooling-off applicability decided per product (REG-D04); screens/disclosure updated if required
- [ ] Collections policy approved (templates, buckets, tenor/rollover rules — D-08/D-11); **no contact-list use anywhere**
- [ ] Marketing materials pass the §3.3 checklist (complaints contact, regulated-entity statement, SEC contact; no assured-return language for lenders)

## Gate 4 — Providers contracted (D-23)

- [ ] PayMongo (or chosen rail) contracted: test-mode acceptance signed off, live keys issued, **webhook endpoint registered** (`/loans/disbursements/webhook/paymongo` + `/payments/webhooks/paymongo`) with signing secret in env (`PAYMONGO_WEBHOOK_SECRET`)
- [ ] GCash FDS / Maya onboarding completed if those rails are selected (prefunding float + dual-control SOP documented)
- [ ] SMS/email/push + document storage vendors contracted with RA 10173 data-processing agreements (D-24)
- [ ] CIC/liveness vendor decision executed (REG-D06) — or manual-review SOP staffed

## Gate 5 — Data & infrastructure (M5 finish)

- [ ] PostgreSQL provisioned; `DATABASE_URL` set outside the repo (region confirmed with DPO, REG-D10)
- [ ] `npm run prisma:migrate:deploy` applies both migrations (`20261206000000_init`, `20261206010000_module_models`) cleanly on an empty database
- [ ] Prisma seed run (SAMPLE data only in dev/staging — never production personal data)
- [ ] Sandbox store swapped for Prisma-backed repositories module-by-module; full test suite re-run green against the database
- [ ] `npm run backup:drill` passes (dump → restore → verify) and the drill is entered into the ops calendar
- [ ] Hosting deployed from CI with lockfile installs, pinned versions, loopback binding behind proxy, tested restore documented (D-25)

## Gate 6 — Clients (M13/M14 finish)

- [ ] Mobile app run on emulator/device (Android SDK/Xcode machine): OTP, quote→apply→disclosure, payments, items, documents, privacy all exercised against staging API
- [ ] App-store listings created under the **licensed entity's** developer account with financial-services declarations matching the CA
- [ ] Admin/borrower web deployed (esbuild-wasm builds verified) with real domains + CORS origins finalized

## Gate 7 — Security & privacy (M16 finish)

- [ ] External pre-go-live code security audit completed (sign-in, authorization, uploads, payments); findings remediated — results kept outside the repo per Permissions Standard §8
- [ ] NPC registration filed (DPS + DPO within 20 days of commencement; updates within 10 days) or sworn declaration filed if exempt — REG-D10
- [ ] Breach runbook rehearsed once end-to-end (72-hour clock, PDBNF contents assembled, ASIR updated)
- [ ] Retention schedule configured from counsel values; disposal job demonstrated on a staging record

## Gate 8 — Sign-off

| Signatory | Role | Date | Evidence refs |
|---|---|---|---|
| _(owner)_ | Business Owner — Decision-Log approval record completed for production (replaces the M5-foundation approval) | | |
| _(counsel)_ | Philippines counsel — REG-D01, REG-D05, REG-D09 memos | | |
| _(accountant)_ | Accountant — computation oracles + GL/tax (D-07/D-21) | | |
| _(DPO)_ | Data Protection Officer — NPC posture + retention (REG-D10) | | |

**Deferred by design (not launch blockers):** cooperative module M17 (own gate + CDA readiness), merchant self-service portal, secondary participation trading, lender marketplace public solicitation until REG-D01 explicitly clears it.

*End of checklist. Update this file's version whenever any gate closes; the Decision Log remains the approval record of truth.*
