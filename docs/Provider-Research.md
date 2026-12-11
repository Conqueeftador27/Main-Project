# Payment Provider Research — Disbursement & Collections (PH)

**Version:** 1.0
**Date:** 2026-12-06
**Status:** Research memo for Decision D-23 / Backlog M9 task "Provider research". Public list prices checked 2026-12-06; **no provider is contracted**, and eligibility for a not-yet-licensed lender cannot be confirmed until the entity exists (REG-D01). Fees below are list prices — several are VAT-exclusive — and must be re-quoted in writing during onboarding.

## 1. Bottom line

| Need | Best-fit candidate (sandbox now → production later) | Why |
|---|---|---|
| Sandbox integration today | **PayMongo test mode** | Self-serve test keys, documented disbursement + collection APIs, ₱10/payout |
| Production disbursement at scale | **GCash FDS** (₱5/success) pending partner approval, or PayMongo payouts | Cheapest per-payout fee; GCash API access is partner-gated, portal flow is self-service |
| Borrower repayment breadth (cash-in outlets) | **Dragonpay** as secondary rail | 35,000+ outlets, lending-specific product, ₱15–₱20 mass payout |
| Alternate e-wallet rail | **Maya Business disbursements** | Real-time, bulk via Business Manager; current API fees are quote-based — confirm in writing |

The adapter already in the codebase (`DisbursementRecord.method: gcash|maya|bank`, provider refs, maker≠checker confirmation) maps onto all four without schema change. What changes per provider is fee treatment in the disclosure (see §4).

## 2. Comparison (public list terms, checked 2026-12-06)

| Provider | Disbursement product | Payout fee | Speed / limits | Funding model | Collections (inbound) | Settlement |
|---|---|---|---|---|---|---|
| **GCash for Business** | Funds Disbursement Service (FDS), non-payroll; PowerPay+ for payroll | **₱5 per successful disbursement** (FDS); PowerPay+ custom | Real-time crediting on approval; payee constrained by GCash wallet limits + configurable per-payee monthly count/amount thresholds | **Pre-funded wallet**, no maintaining balance; top-ups Mon–Sat 9AM–4PM, ~2h processing, funds reflect ~4h after proof | GCash acceptance via gateways (~2.23% via PayMongo list) | T+1 business day via PesoNet (net of fees or invoiced); settlement report, dispute within 5 business days |
| **Maya Business** | Maya Disbursements / bulk transfers from Business Deposit | **Quote-based** (historical "zero fees when crediting" marketing needs written confirmation) | Real-time crediting, 24/7 via Business Manager; bulk CSV upload | Business Deposit account (no maintaining balance marketed) | Maya wallet via gateways (1.79% via PayMongo list); QRPh | Per contract; sandbox → acceptance testing → production keys |
| **PayMongo** | Disbursements (Transfers infra) | **₱10 per transaction** (InstaPay/PesoNet), VAT-exclusive; 1 free/week; volume rates available | InstaPay real-time (final status ≤20 min), **₱50,000/txn cap**; PesoNet same/next banking day, ₱10M cap, published cut-off cycles; batches to ~1,000–2,500 | PayMongo Wallet balance must cover amount + fee | GCash 2.23% · Maya 1.79% · QR Ph 1.34% · cards 3.125%+₱13.39 · online banking 0.71% or ₱13.39 (all VAT-exclusive) | Standard 2–7 days; instant settlement option costs extra |
| **Dragonpay** | Mass Payout + lending disbursements/repayments | **₱15–₱20 per payout** (VAT-inclusive; ₱20 for BDO/BPI/PSBank, ₱15 other banks/wallets) | Real-time disbursement marketing; borrower-ID-tagged repayments | Per contract | Online banking ₱10 · OTC banking ₱15 · payment centers ₱20 · e-wallets variable · recurring ₱20/txn | Varies by channel/plan (not fixed publicly) |

All four require corporate onboarding: SEC registration, articles, GIS, BIR Form 2303, authorized-signatory IDs, beneficial-ownership and AML documentation (GCash publishes the longest checklist; representative responds in 1–14 business days). **None can be contracted before the licensed entity and its CA exist** — sequencing: incorporate/CorpSec docs (REG-D01) → CA → provider onboarding → sandbox → acceptance → production keys.

## 3. Sandbox & integration notes

- **PayMongo:** self-serve test mode (test API keys, documented Transfers/Disbursements + webhooks). Fastest path to a real adapter implementation against a sandbox.
- **Maya:** sandbox via Business Manager/RM coordination; published partner journey ≈1 week account/sandbox + 2–4 weeks build + acceptance testing before production keys.
- **GCash:** API Portal access is for **selected partners** (account-manager gated); the FDS portal flow is self-service but operational (pre-fund → upload/approve), with multi-level approver confirmation that matches our maker≠checker model.
- **Dragonpay:** lending-specific pages (disbursement + repayment + borrower ID), broad cash-in network — relevant if borrowers repay in cash at outlets; confirm sandbox/API docs during onboarding.

## 4. Design implications (feed REG-D02/D03/D-06, not just D-23)

1. **Rail limits shape disbursement design.** InstaPay caps at ₱50,000/txn: a ₱100,000 business loan cannot disburse in one InstaPay payment. The adapter must route by amount (InstaPay ≤₱50k real-time; PesoNet/bank above, cut-off aware) — this is a *rail* split of one disbursement leg, never a loan split (MC 14 anti-circumvention is about loan structuring; document the distinction in ops SOPs).
2. **Provider fees affect disclosure math.** Flat ₱5–₱20 payout fees are immaterial; percentage collection fees (1.34–2.23%) are not — on a ₱3,766.66 installment that's ₱50–₱84 per payment. If any provider fee is passed to the borrower it must appear in the RA 3765 finance charge and MC 14 EIR computation; if absorbed, it's lender margin cost. The pricing engine's `feePercent` is product-level today — a per-rail fee policy (absorb vs disclose-and-pass) is a Decision D-06 companion item.
3. **Prefunding is a treasury control.** GCash FDS and PayMongo both run on wallet balances. Funding the float needs dual control (fits our maker≠checker disbursement), daily reconciliation (M10 module exists), and float limits in policy (D-08 lineage).
4. **BSP Circular No. 1238 (effective 4 Jul 2026, as reported by PayMongo)** requires transfer fees to be transparent and proportionate — another reason pass-through fees must be explicit in disclosures, never buried.
5. **Collection economics favor borrower-initiated bank/InstaPay** (₱10–₱13.39 flat) over % gateways for small installments; keep gateway links (QR Ph 1.34%) as convenience fallback, and Dragonpay-style cash-in only if field collection is ever approved policy.

## 5. Recommendation (for owner approval — Decision D-23 stays open until signed)

1. **Now (sandbox):** implement the PayMongo adapter against test mode behind the existing provider-ref/webhook seam; keep GCash/Maya/bank rails selectable per disbursement.
2. **At incorporation:** open GCash FDS + Maya Business onboarding in parallel (paperwork overlaps), request written fee quotes (Maya especially), and confirm lending-company eligibility + CA document requirements with each provider's compliance team.
3. **Production default hypothesis:** GCash FDS for e-wallet disbursement (cheapest, real-time), PesoNet/bank for >₱50k, PayMongo/QR Ph for collection links, Dragonpay only if cash repayment outlets become a policy requirement.
4. **Contract checks before signing:** fee VAT treatment, settlement timing and dispute windows, webhook signing/replay terms, data-processing agreement (RA 10173 PIP terms), exit/data-return, and any per-transaction or monthly caps that contradict our product ranges (Decision D-06).

## 6. Sources (checked 2026-12-06)

- GCash Help Center — GCash for Business Disbursement Service (FDS ₱5, pre-funding, limits, corporate requirements); GCash API Portal FAQs; GCash Transaction Settlement Rules (T+1 PesoNet).
- Maya — Business banking/transfers pages; Maya Disbursements help article (2024, zero-fee crediting claim flagged for re-confirmation); Maya Partner Journey (sandbox → acceptance → production timeline); developers.maya.ph transfer docs.
- PayMongo — Pricing page (collection %, payouts ₱10 VAT-excl); Disbursements docs (InstaPay ₱50k cap/20-min final status, PesoNet cycles/caps, batches); Financial Services lending page; disbursement-in-PH blog (11 Sep 2026, BSP Circular 1238 note).
- Dragonpay — Pricing page (mass payout ₱15–₱20 VAT-incl, channel fees); Lending Solutions page (real-time disbursement/repayment, borrower ID).
- Wise comparison (Jun 2026) used only for settlement-cycle corroboration.

## 7. Implementation note (2026-12-06 — adapter slice landed)

Per §5.1, the disbursement path now goes through a `PaymentProvider` adapter in `apps/api/src/providers/`: `SandboxProvider` (deterministic refs, default) and `PayMongoProvider` (Transfers V2 `POST /v2/batch_transfers`, Basic auth with the secret key, InstaPay ≤₱50,000 / PesoNet above, integer centavos, our disbursement id as `reference_number`). Selection is by `PAYMENTS_PROVIDER` env (factory fails fast without `PAYMONGO_SECRET_KEY` + source account name/number). The PayMongo client is fake-fetch tested only — **no live/test-mode keys exist yet**, so no real PayMongo call has been made. Legacy wallet-transaction endpoints were decommissioned 5 Apr 2026 and are not used. GCash/Maya adapters slot into the same interface once onboarding produces credentials.

*Next step on this memo: owner marks D-23 Approved/Changed/Deferred; contracting starts only after entity incorporation + CA (REG-D01/D13).*
