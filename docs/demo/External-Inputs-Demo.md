# DEMO External Inputs (simulated — not real)

> **DEMO ONLY.** Everything in this file is invented so the local demo can run end-to-end.
> These are **not** real counsel/accountant decisions, not real credentials, and not a
> licensing claim. Real inputs replace each row below before any production use; the
> Decision Log (`docs/Decision-Log.md`) remains the record of truth and is unchanged.

Local values are wired in `apps/api/.env` (gitignored): sandbox provider forced,
fake PayMongo test key + webhook secret, demo JWT/OTP secrets. `DATABASE_URL` is
intentionally left blank — there is no PostgreSQL in this environment, so the API
still runs on the sandbox in-memory store and `/health` reports `not_configured`.

## Simulated decisions (stand-ins for REG-Dxx / D-xx)

| Item | Simulated demo value | Real input that replaces it |
|---|---|---|
| **REG-D01** Entity structure | Financing company as lender of record; individual lenders fund via FC-issued participations (demo only) | Signed counsel memo (D-13) |
| **REG-D02** Interest method | Outstanding-balance (engine default); flat available per version | Accountant-confirmed method + oracle examples (D-07) |
| **REG-D03 / D-06** Product terms | Salary: ₱5k–₱50k, 3–12 mo, 2.00%/mo + 1.00% fee · Business: ₱10k–₱100k, 3–24 mo, 2.50% + 1.00% · Item: ₱3k–₱150k, 6–24 mo, 2.50% + 1.00% · Late: 5.00%/mo (matches API seeds) | Signed product sheets (D-06) |
| **Allocation / rebate** | Fees → interest → principal (engine SAMPLE v1); early settlement recomputes remaining interest pro-rata | Accountant-confirmed formulas (D-07) |
| **REG-D04** Cooling-off | Not applied to these loan products in demo | Counsel determination (D-15) |
| **REG-D05** Circular texts | MC 14 s.2025 + MC 20 s.2026 as researched in Regulatory Design §3.5–3.6 | Official-text verification (D-14) |
| **REG-D06** CIC / IDs / liveness | No bureau check; PHILSYS/gov-ID + manual selfie review queue | Vendor/manual decision (D-16) |
| **REG-D07** Cooperative | Deferred; SEC entity only in demo | Coop-phase gate (D-17) |
| **REG-D08** AML | MLRO role exists; KYC document gates on; no transaction reports filed (sandbox) | AML program + screening vendor (D-18) |
| **REG-D09** Item legal form | Chattel mortgage over the item until fully paid; ownership transfers at final payment | Counsel-confirmed form (D-19) |
| **REG-D10** Privacy | DPO (fictional): `dpo@placeholder.example`; retention demo: loan/KYC records 5 years post-closure, audit 7 years | Real DPO appointment + NPC filing + retention schedule (D-20) |
| **D-01 / REG-D11** Brand/OLP | "Marketplace Lending (SAMPLE)" — placeholder, 60-month lock-in noted | Legal/trade name decision |
| **D-09** Approval limits | Super admin ₱1,000,000 (co-approve ≥ ₱250,000); Loan officer ₱100,000 (≥ ₱50,000) — matches seeds | Owner-approved CASA table |

## Simulated provider inputs (fake credentials — sandbox only)

| Key (env) | Demo value |
|---|---|
| `PAYMENTS_PROVIDER` | `sandbox` (forced in demo `.env` — no real API calls) |
| `PAYMONGO_SECRET_KEY` | `sk_test_DEMOONLY0000000000000000` (invalid at PayMongo by design; setting `PAYMENTS_PROVIDER=paymongo` with it returns provider errors, which the API surfaces as 502) |
| `PAYMONGO_SOURCE_ACCOUNT_NUMBER` | `0000000001` |
| `PAYMONGO_SOURCE_ACCOUNT_NAME` | `Marketplace Lending Corp. (SAMPLE)` |
| `PAYMONGO_SOURCE_BIC` | `PAEYPHM2XXX` |
| `PAYMONGO_WEBHOOK_SECRET` | `whsec_demo_test_only` (signing test payloads locally works with this value) |
| `DATABASE_URL` | *(blank)* — intended provisioned value: `postgresql://demo:demo@127.0.0.1:5432/ph_marketplace_demo` once a local PostgreSQL exists |

## Try the webhook path locally

```powershell
# 1) start the API (sandbox provider + demo .env)
npm run api:dev
# 2) in another terminal, sign + POST a checkout_session.payment.paid event
node -e "const c=require('crypto');const t=Math.floor(Date.now()/1000);const b=JSON.stringify({data:{id:'evt_demo_1',type:'checkout_session.payment.paid',data:{id:'cs_demo',attributes:{livemode:false,reference_number:'<paymentId>'}}}});console.log(t+'.'+c.createHmac('sha256','whsec_demo_test_only').update(t+'.'+b).digest('hex'));console.log(b)"
```

## What still cannot be simulated away

Real SEC licensing/capital, a running PostgreSQL (migrations + store swap), provider
contracting and live keys, NPC filing, and any production pricing — those need the
real-world inputs in `docs/Launch-Readiness-Checklist.md`, Gate 1–8.
