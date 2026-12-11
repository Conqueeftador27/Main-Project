# Philippine Lending Marketplace — System Design and Architecture

**Version:** 1.0
**Date:** 2026-12-06
**Status:** DRAFT for owner + counsel approval — approval record in Decision-Log. No production coding before the design + plan gate.
**Companions:** `Project-Discovery-and-Requirements.md` (FR-01…52) · `Regulatory-Design-and-Compliance.md` (REG-01…10, REG-D01…D11) · `Database-Design.md` · `Development-Backlog-and-WBS.md`
**Standards read:** Index v1.7, Design & Architecture v1.2, Coding v1.0, Web & UX v1.2, Permissions & Security v1.1, Documentation v1.0, File Naming v1.0.

## 1. Executive summary

One modular-monolith platform serves borrowers, lenders, merchants and staff across two regulated entities (SEC lending/financing company first; CDA cooperative deferred), with hard entity isolation, a server-side pricing/disclosure engine, provider adapters, and compliance modules (privacy center, FCPAM complaints, collections guardrails, regulator reporting) built as first-class parts of the system — not afterthoughts. The built mobile + admin prototypes are the visual/behavioral reference; production rebuilds them on the stack in §4 behind real auth, persistence and provider sandboxes.

**Out of scope** (must not contradict other documents): cooperative savings/deposits; secondary trading of participations; merchant self-service portal in v1; any contact-list or shaming collections feature; production lending until licensing, capital and OLP registration in Regulatory §3.6 are satisfied. Lender-side production funding is **blocked** until REG-D01 (entity structure) is signed.

## 2. UI/UX design

### 2.1 Screen inventory per role

**Borrower (mobile-first app; web mirrors):** welcome/role select · register/OTP/login · profile + KYC documents status · notifications · support/FCPAM entry · home (cost preview hero, to-dos) · cash products + detail/calculator · application (2 steps + review with acknowledgment) · tracking · offer/disclosure (frozen TILA statement, accept/decline) · my loans + schedule + prepayment figure · pay (simulated in demo; provider-verified in prod) · payment history/receipts · item catalog · item detail (cash price vs financed separation) · item application · delivery tracking · ownership confirmation · privacy center (my consents, my rights requests).

**Lender (mobile + web):** lender home/portfolio summary · listings browse (cash/item tabs, filters) · listing detail (terms, progress, risk label) · fund flow + confirmation · portfolio & earnings · repayment feed · withdraw.

**Merchant (admin-managed in v1):** catalog/stock maintained by staff; merchant record, payout account verification and delivery confirmations recorded in admin.

**Admin web (desktop-first, 360px-usable):** as prototyped — Dashboard · Applications queue + detail · KYC queue · Listings & Items · Payments · Complaints · Privacy (requests + breach) · Reports (CSV packs) · Users · Settings (entity/license, OLP registry, pricing versions) · Audit Log · Cooperative (deferred placeholder). Role-based visibility per Regulatory §9.

### 2.2 Key flows (with dead-ends)

1. **Borrow cash:** estimate → apply → affordability → frozen disclosure shown + acknowledged → offer accept → disbursement. Dead-ends: ceiling breach capped at calculator with explanation; affordability fail → reason codes + appeal; expired offer → new application path; rejected doc → re-upload.
2. **Buy item on installments:** catalog → detail (cash price, down payment, financed amount, finance charge ₱, EIR, own-after date) → apply → disclose/accept → merchant payout + delivery → installments → ownership transfer event. Dead-ends: out of stock (notify/back), delivery dispute → complaint with charge suspension.
3. **Fund a listing (post REG-D01):** risk disclosure + suitability acknowledgment on first funding → confirm restating amount/term/yield basis → allocation or hard stop if filled mid-confirmation.
4. **Pay:** instructions → "screenshot is never proof" → provider-verified success → receipt + history; failed/duplicate webhook → reconciliation queue, never double-posted.
5. **Staff decide:** queue → record (affordability, disclosure, docs) → approve/reject with reason → audit entry; approval limits and maker≠checker enforced server-side.
6. **Complaint/privacy:** registry entry → timers (ack ≤2bd, resolve ≤30d; breach 72h) → escalations → regulator-ready exports.

### 2.3 Design system (approved, Brief v1.1)

**Red and gold**: deep red anchor `#8f1d22` (hover `#671318`), gold `#c19a2e`, warm ivory paper `#f8f2e4`/`#efe3c8`, warm-white surfaces, brown-black ink `#2b1b16`; semantic green/amber/red reserved for status (always icon + text). Inter/system sans; body ≥16px; tabular ₱ figures `₱1,234.56`; dates `DD MMM YYYY`, Asia/Manila. Inline SVG icons in one set (Lucide-style paths), never emojis. One filled primary button per screen/panel; passbook dotted leaders under money rows (signature detail from the prototypes). Breakpoints: 360px base → tablet → desktop; admin tables scroll inside their container on mobile; single-pane navigation with visible back on phones. All prototype visuals must match this system before delivery (Design Standard §1).

## 3. System architecture

```
 Borrowers / Lenders (Expo mobile) ─┐
 Borrower & lender web (React) ─────┼─ HTTPS /api/v1 ─► API (NestJS modular monolith)
 Merchant/staff admin web (React) ──┘                      │
                                            ┌──────────────┴───────────────┐
                                            │ identity & access · entities │
                                            │ products/pricing/disclosure  │
                                            │ applications & credit        │
                                            │ loans, items, listings       │
                                            │ payments & reconciliation    │
                                            │ collections guardrails       │
                                            │ complaints (FCPAM)           │
                                            │ privacy center & breaches    │
                                            │ reports (SEC/CDA/NPC)        │
                                            │ accounting feed & audit      │
                                            └──────┬───────────────┬───────┘
                                       PostgreSQL (per-entity     Provider adapters:
                                       ledgers, entity_id)        payments · SMS/email/push
                                       Object storage (docs)      bureau · liveness · storage
                                       Redis/BullMQ (jobs phase)  Regulator export packs
```

Principles: modular monolith first (split only on measured scale — Decision D-18 pending approval); `entity_id` scoping enforced in a shared query helper (one missed filter = cross-entity leak); provider **Adapter+Factory** pattern (payments/SMS/email/storage/bureau) with idempotency keys; **Strategy** pattern for interest methods and fee variants (REG-D02); internal events only when a controller would call 3+ services; polling/notifications over websockets by default; jobs (reminders, timers, report generation, retention disposal) via BullMQ when triggers are real.

## 4. Tech stack (carry-over basis — confirm at gate, Decision D-18)

| Layer | Choice | Why |
|---|---|---|
| API | Node.js + NestJS + TypeScript | Structured modules, typing, hiring pool |
| DB | PostgreSQL + Prisma | Ledgers/transactions fit; migrations; decimal fields |
| Jobs | Redis + BullMQ at payments/collections phase | Retries, reminders, deadline timers |
| Web | React + Vite + TypeScript (admin-web, borrower-web) | One codebase pattern; lender views inside borrower-web by role |
| Mobile | React Native + Expo + TypeScript | Android/iOS one codebase; phone-framed demo is the reference |
| Money | `decimal.js` server-side | Floats banned for money |
| Docs API | OpenAPI from Nest | Live contract source |
| Tests | Vitest/Jest + API integration; oracle tests for computation | Money must be provable |

Hosting not chosen (REG-D10/D-21): pinned versions, tested restore, loopback binding behind proxy, secrets in env only, region decision with DPO.

## 5. Database schema

Full design in `Database-Design.md`. Headlines: `entity_id` NOT NULL on every financial/personal record; versioned product terms snapshotted per loan; frozen disclosure statements; immutable postings (reversals only); status history with actor+reason; cooperative tables present in schema but feature-gated (deferred phase).

## 6. API design (outline — OpenAPI is the live list per phase)

Grouped by module: auth/sessions/OTP · persons/borrowers/lenders/merchants + KYC · consents & privacy requests · products + calculator preview · applications + affordability · disclosures/offers · loans/schedules · items/delivery/ownership · listings/participations (gated) · disbursements · payments/webhooks/reconciliation · collections activities · complaints · breach incidents · reports/exports · admin (entity/license/OLP registry, pricing versions, users/roles, audit read). Conventions: named permissions (`loans:approve`, `privacy:breach:edit`…), role/permission from server-side assignment only (never request body), server paging (`limit/offset/total`, stable order), validation at every boundary, consistent error shape, no stack traces to clients.

## 7. Frontend architecture

Monorepo (pnpm workspaces): `apps/api`, `apps/admin-web`, `apps/borrower-web`, `apps/mobile`; `packages/` only when duplication is proven. Shared design tokens mirror §2.3; money formatting centralized (Intl `en-PH`, tabular); forms validate on blur/submit (not while typing), labels bound `for/id`, OTP single-field with `autocomplete="one-time-code"`, focus moves to step heading, progress shown on multi-step flows; drafts persist so leaving costs nothing (Zeigarnik/Goal-Gradient per Web & UX Part B).

## 8. Security (right-sized)

Always: TLS, encryption at rest for documents, Argon2id passwords + staff MFA, short-lived signed document URLs, masked logs, least-privilege DB user, security headers, rate limits on public routes, tested backups, append-only audit log, segregation of duties (maker≠checker, approval limits). Uploads: allowlist + magic-byte validation after write. Deferred with triggers stated: stronger token signing/file malware scanning when real document volume starts; SIEM at scale. Pre-go-live: focused code security audit of sign-in, authorization, uploads, payments (Permissions Standard §8). Sensitive-data flag: IDs/biometrics/financial records drive the §9-access matrix (Regulatory §9) and DPO review.

## 9. Deployment and handover

Contract-first provider adapters in sandbox until contracts exist (D-19); deploy from CI with lockfile installs; no secrets in repo (template env names only). Launch gates: SEC CA + paid-up capital tier + OLP registration (max 5, name lock-in noted) before any public OLP; app-store financial-services declarations matching the licensed entity. **Handover:** owner owns domain, hosting accounts, repositories and credentials; transfers recorded in the access register at completion; DPO/Compliance named as ongoing owners of NPC/SEC reporting calendars.

## 10. Development phases (summary — detail in Backlog)

M1–M4 documents/wireframes → **approval gate** → M5 backend foundation → M6 identity/KYC/privacy basics → M7 pricing/disclosure engine → M8 applications/approvals → M9 loans/disbursement → M10 payments → M11 item financing → M12 lender marketplace (**blocked on REG-D01**) → M13 mobile → M14 web portals → M15 collections/complaints/reports → M16 testing/security/launch → M17 cooperative (deferred, own gate). Per-phase observable acceptance criteria live in the Backlog.

## 11. Risks

Top: licensing/structure (REG-D01) — a wrong guess reshapes the marketplace; disclosure/pricing breach (engine hard blocks + frozen statements mitigate); collection-conduct enforcement (guardrails by construction); privacy breach of IDs/biometrics (encryption, least privilege, 72h rehearsal); interest-math disputes (decimal engine, accountant oracle examples, REG-D02 method decision); item-financing legal/repossession exposure (REG-D09); provider sandbox surprises (adapters + sandbox phase); two-sided scope explosion (phased gates, nothing silent).

## 12. Configuration by name only

`DATABASE_URL`, `JWT_SECRET` (+ refresh settings), `CORS_ORIGIN`, `STORAGE_*` (bucket/keys for private docs), `PAYMENT_*` per provider, `SMS_*`, `EMAIL_*`, `BUREAU_*`, `LIVENESS_*`, `REDIS_URL`. Values live in environment files outside the repo; `example.env` carries placeholders only.
