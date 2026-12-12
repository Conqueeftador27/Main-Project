# Philippine Digital Lending Platform — System Design and Architecture

**Version:** 1.2
**Date:** 2026-12-06
**Status:** M2 finalized — awaiting owner sign-off at the M2 gate
**Changelog v1.2:** M2 finalization: module catalogue (§12), endpoint inventory (§13), configuration names (§14); owner confirmed v1.1 corrections and documents-only M3 on 2026-12-06.
**Changelog v1.1:** Owner decisions applied: both entities launch together; one shared person record with per-entity borrower accounts.
**Approval:** Owner approved v1.0 with corrections 2026-12-06 (Decision-Log D-01/D-02/D-03). Approver: Business Owner. Date: 2026-12-06. Versions approved: v1.0 set; v1.1 corrections for confirmation at M2 gate.
**Standards read:** Index v1.5, Planning v1.0, Design & Architecture v1.2,
Coding v1.0, Web & UX v1.1, Documentation v1.0,
Permissions & Security v1.1, File Naming v1.0

> Simple-language summary: one backend ("the brain and the record book"),
> three screens that talk to it (phone app, borrower website, staff
> dashboard), and one database where every record says which of the two
> businesses it belongs to. We build it as one backend split into clear
> modules (like departments in one office) rather than many separate
> systems — simpler, cheaper, and easier to fix, while still keeping the
> two entities' records strictly separate.

---

## 1. Executive Summary

**Builds:** a multi-entity lending platform — SEC lending company plus CDA
cooperative on a shared platform with separate ledgers, rules, and access —
covering borrowers (mobile + web), staff operations (admin dashboard), loan
origination and servicing, payments, disbursement, collections, accounting
integration, audit, and reporting. PHP (₱), dates as DD MMM YYYY, timezone
Asia/Manila. **Launch decision (D-01, owner, 2026-12-06): both entities launch
together** — go-live is gated on readiness under both regulators (Backlog M15).

**Out of scope:** production pricing values (owner/counsel to approve), credit
scoring models, a specific e-signature or payment vendor, migration of
existing books, and any BSP-licensed activity. See Discovery §5.

**Expected load:** unknown until owner confirms Year-1 volume (Decision-Log).
Design target for the modular monolith: comfortable headroom well beyond a
single-branch launch; resize hosting as volume is confirmed.

## 2. UI/UX Design

### 2.1 Screen inventory per role

Borrower (mobile-first; web portal mirrors the same tasks):

| Screen | Mobile | Web portal |
|---|---|---|
| Register / OTP verify / login / password recovery | Yes | Yes |
| Complete profile (personal, address, employment/business, emergency contact) | Yes | Yes |
| Identity verification (upload ID, selfie if adopted, document status, why rejected) | Yes | Yes |
| Cooperative membership (apply, status, membership number) — members only | Yes | Yes |
| Product catalog (only products the borrower is eligible for) + requirements | Yes | Yes |
| Loan calculator (estimate, clearly labeled) + total-cost disclosure | Yes | Yes |
| Application form + document upload + submit | Yes | Yes |
| Application tracking with status reasons in plain language | Yes | Yes |
| Loan offer review + accept/reject terms | Yes | Yes |
| My loans: balances, next due, overdue, schedule, history | Yes | Yes |
| Pay loan (provider instructions/reference) + payment history + receipts | Yes | Yes |
| Notifications inbox; support tickets/FAQs/complaints | Yes | Yes |

Staff (admin dashboard — desktop-first for data-dense work, fully usable at
phone width; one responsive app, not a separate mobile admin):

Executive dashboard (per entity, never blended); entity & branch management;
borrower & membership management; KYC queue; product management (with version
history); application pipeline (submitted → evaluating → for approval);
credit assessment workbench; approvals inbox (own queue only, never own
applications); loan booking & agreement generation; disbursement queue;
amortization servicing; payments & reconciliation (unmatched/failed views);
cashier (branch collections, float, end-of-day); collections &
delinquency worklists; accounting (journal view, period status, mappings);
financial & regulatory reports; users/roles/permissions; audit trail;
compliance (consents, complaints, retention jobs); system settings
(per-entity configuration).

### 2.2 Key flows (with dead-ends)

1. **Borrow:** register → verify mobile OTP → complete profile → upload
   documents → eligibility check → pick an *eligible* product → calculator
   shows total payable → apply → track status. Dead-ends: wrong OTP (limited
   tries, resend timer); rejected document (plain-language reason + re-upload);
   ineligible product (not shown at all — no dead-end offered).
2. **Offer to disbursement:** staff verify → credit assessment → approval
   (within limits, not own application) → offer issued → borrower accepts →
   agreement generated → disbursement by authorized role → confirmation →
   loan account + schedule active. Dead-ends: borrower lets offer expire
   (status Expired, re-apply path); approver lacks limit (routes up, never
   hard-stops silently); disbursement provider failure (stays For Disbursement,
   retryable, never half-posted).
3. **Pay:** borrower gets payment instructions/reference → pays via provider
   or branch → webhook/manual verification posts payment → allocation across
   schedule → receipt + notification. Dead-ends: duplicate webhook (ignored by
   idempotency key, logged); amount mismatch (For Verification queue, staff
   resolve — never auto-guess); reversed provider payment (reversal entry,
   balance restored, borrower notified).
4. **Staff queues:** every queue shows only records for the staff member's
   entity(ies) and permission. Empty queue says so plainly. Expired session
   returns the user to their last safe page after re-login (drafts preserved).

### 2.3 Design system basics (provisional — no brand supplied yet)

- Palette: a neutral, professional fintech default (deep green/blue anchor,
  warm neutrals, one accent for primary actions) — **provisional** until the
  owner supplies brand colors/logos for each entity. The two entities get
  visually distinct branding in their borrower-facing screens.
- Typography: highly legible sans (e.g., Inter or platform system fonts on
  mobile); body ≥16px; numbers tabular for money columns.
- Money always `₱1,234.56`; dates `DD MMM YYYY`; timezone Asia/Manila.
- Icons: SVG icon set (Lucide) — never emojis in UI. One filled primary button
  per screen; warnings use icon + text, never color alone.
- Accessibility/responsive: base layout at 360–390px, then larger breakpoints;
  touch targets ≥44×44px (48dp Android guidance); inputs 16px; single-pane
  mobile navigation with visible back; light pages for mid-range phones on
  mobile data. Unslop pass after first working version of each UI and again
  before delivery (per Web & UX Standard) — noted as a backlog task, credit kept.

## 3. System Architecture

```
                ┌────────────────── Borrowers ──────────────────┐
                │  Mobile app (Expo)      Borrower web (Vite)   │
                └───────────────┬───────────────┬───────────────┘
                                │  HTTPS /api/v1  │
┌──────── Staff ────────┐       │               │
│ Admin web (Vite)      │───────┘               │
└───────────┬───────────┘                       │
            ▼                                   ▼
┌───────────────────────────────────────────────────────────────┐
│  Backend API — NestJS modular monolith (one deployable)       │
│  Modules: identity & access · entities/branches · borrowers   │
│  & KYC · cooperative · products · applications & credit ·     │
│  approvals · loans & computation · disbursements · payments · │
│  collections · accounting integration · notifications ·       │
│  support · reports · audit · compliance & settings            │
│  Cross-cutting: entity scoping · RBAC · audit log · decimal   │
│  money engine · idempotency · provider adapters (payments,    │
│  SMS, email, storage) · background jobs (queues)              │
└──────┬──────────────┬───────────────┬──────────────┬──────────┘
       ▼              ▼               ▼              ▼
  PostgreSQL      Redis (jobs/    Private object  Providers:
  (records +      cache, later    storage for     GCash/Maya or
  ledgers)        per phase)      KYC documents   aggregator, SMS,
                                                     email, push
```

**Pattern choices and why (design standard: simple by default):**

- **Modular monolith** — one backend, modules as departments. Trigger to split
  later: a module needs independent scaling/deployment. Not now.
- **Adapter + Factory** for payments, SMS, email, storage — providers change or
  are swapped; one interface, one file per provider, factory picks by setting.
- **Strategy** for interest calculation and payment allocation — flat vs.
  diminishing, CF waterfall variants, chosen by product/version config.
- **Idempotency** for payments/webhooks — stored provider reference + key so
  repeats never double-post.
- **Internal events** (small emitter) only when one action starts triggering
  3+ side effects (e.g., disbursement → schedule, journal, notification).
  Optional until that trigger is real.
- **Polling** for admin queues/notifications by default (no WebSockets) —
  simpler and adequate; justify later only by volume/latency evidence.
- **Entity scoping:** shared schema, `entity_id` on every scoped table, all
  queries through a scoped helper that always applies the filter (Coding
  Standard §3). Application-layer scoping is mandatory from day one;
  PostgreSQL row-level security as a second line is evaluated once the data
  layer exists (deferred with trigger: before production personal data).

**Money integrity:** the server is the only source of truth. The app/web
calculator is a preview labeled "estimate"; the binding schedule is computed
server-side at booking and frozen on the loan. All money math uses a decimal
library (`decimal.js`), never JavaScript floats.

## 4. Tech Stack

| Layer | Choice | Why |
|---|---|---|
| Backend | Node.js + NestJS + TypeScript | Owner preference; structured modules; large hiring pool; strong typing |
| Database | PostgreSQL via Prisma ORM | Correct fit for ledgers/transactions; Prisma migrations + type safety; decimal fields |
| Jobs/cache | Redis + BullMQ — introduced at the disbursement/payment phase, when retries/reminders are real | Avoids unused infrastructure before its trigger |
| Web apps | React + Vite + TypeScript | Owner preference; fast dev; shared patterns between both portals |
| Mobile | React Native + Expo + TypeScript | One codebase for Android/iOS |
| Money math | `decimal.js` (server) | Exact decimal arithmetic; floats are banned for money |
| API docs | OpenAPI generated from Nest (Swagger) | Single source of endpoints; no hand-maintained list |
| Validation | DTOs with class-validator at every API boundary | Coding standard: validate all input |
| Tests | Vitest/Jest unit + API integration; computation engine gets independent oracle tests | Money code must be provable |
| Repo | Monorepo, pnpm workspaces: `apps/api`, `apps/admin-web`, `apps/borrower-web`, `apps/mobile`; `packages/` only when duplication is proven | Simple first; extract later on evidence |

Alternatives considered: separate microservices (rejected now — operational
cost and distributed-transaction risk for money); a second database for
documents (rejected — private object storage + references in PostgreSQL is
enough); Turborepo/Nx (deferred — pnpm workspaces until build pain is real).

Hosting: **not chosen yet** (Decision-Log). Constraints when chosen: pinned
versions, tested backups/restore, health check on real DB connectivity, secrets
via environment variables, services bound to loopback behind a reverse proxy.

## 5. Database Schema

Full design in `Database-Design.md`. Headline rules: normalized PostgreSQL;
`entity_id` on every financial/personal record; product terms snapshotted per
loan (`loan_product_versions`); append-only financial and audit records;
configurable status history with actor + reason.

### 5.1 Access matrix (signable summary — detail in Database-Design §6)

Roles: Super Administrator · Entity Administrator · Branch Manager ·
Loan Officer · Credit Analyst · Approving Officer · Cashier ·
Disbursement Officer · Collection Officer · Accountant · Auditor ·
Borrower (own records only).

Reading guide: **Full** = view/create/edit own entity; **Post** = create
immutable posted records (correct only by reversal); **Queue** = work items
assigned to that role; **Read** = view only; **—** = no access; **Own** =
borrower's own records only.

| Data | Borrower | Loan Officer | Credit Analyst | Approving Officer | Cashier | Disbursement Officer | Collection Officer | Accountant | Auditor | Entity Admin | Super Admin |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Own profile & KYC docs | Own | View/Queue | View | View | — | — | View (status) | — | Read | Full | Full |
| Cooperative membership | Own (apply) | Queue | — | — | — | — | — | — | Read | Full | Full |
| Loan products & versions | View eligible | View | View | View | — | — | — | View | Read | Full | Full |
| Loan applications | Own (create) | Queue (not own-approved) | Queue | Queue | — | — | — | — | Read | Full | Full |
| Loan accounts & schedules | Own (view) | View | View | View | View | View | Queue | View | Read | Full | Full |
| Payments & allocations | Own (initiate/view) | View | — | — | Post (branch) | — | View | View | Read | Full | Full |
| Disbursements | Own (status) | View | — | — | — | Post | — | View | Read | Full | Full |
| Journal entries | — | — | — | — | — | — | — | Post | Read | Full* | Full* |
| Audit logs | — | — | — | — | — | — | — | — | Read | Read | Read |
| Users & roles | — | — | — | — | — | — | — | — | Read | Full (own entity) | Full |

\* Even Entity/Super Admins cannot edit posted journals — reversal workflow only.

Entity scoping: every "Full/View/Queue" above means **only within the staff
member's assigned entity(ies)**. Cross-entity access requires an explicit
assignment recorded in `user_entity_roles`, and is audited.

Shared person record (owner decision D-02): borrower identity linkage lives in
a minimal `persons` record; all borrower, KYC, loan, and ledger data remain
per entity. Staff reach a person only through their own entity's borrower
link — there is no cross-entity person search for entity staff — and neither
entity's staff can see the same person's loans in the other entity (default:
none). Counsel must confirm the lawful basis/consent for this sharing
(Decision-Log D-14) before it is built in M6. Full rules: Database-Design §4.

## 6. API Design (outline — endpoints built per phase)

REST, `/api/v1`, JSON, OpenAPI-documented. Server-side pagination (`limit`/
`offset` + `total`, stable ordering) on every growing list. Consistent error
shape via central handler (no stack traces to clients). Named permissions
(e.g., `loans.approve`) checked in authorization — never role lists scattered
in routes, and never trust a role field from the request body. Idempotency-Key
header required on payment initiation and accepted on webhooks (plus provider
reference uniqueness). Webhooks: signature verification on raw body before any
posting. Rate limits on all public routes, stricter on OTP/login.

## 7. Frontend Architecture

Borrower mobile and borrower web share task flows, not code, at first;
admin web is its own app. Each app talks only to `/api/v1` (no direct DB).
Drafts auto-save (application forms) so leaving costs nothing; progress shown
("Step 2 of 5"). Sessions: short-lived access token + rotating, hashed refresh
token; staff additionally require MFA. Money is formatted for display only —
all computation server-side. Owner-facing copy: simple language, every fee and
the total payable visible before acceptance.

## 8. Security (right-sized, per standards)

**Always:** TLS everywhere; passwords hashed with Argon2id; staff MFA;
encryption at rest (hosting/database) and private document storage with
short-lived signed URLs; upload validation by file content (magic bytes),
not just extension; masked personal data in logs; append-only audit log;
rate limiting; generic login errors (no account enumeration); OTP attempts
capped with expiry; tested backups; dependency audit before deploy (no known
high/critical vulnerabilities to production); pre-launch code audit focused
on sign-in, authorization, uploads, and payments, run by an approved reviewer
on a secrets-free copy, results kept outside the repo.

**Deferred with triggers:** malware scanning of uploads — add when upload
volume/third-party reviewers justify it (before public launch, decide);
PostgreSQL row-level security — add before production personal data;
distributed rate limiting — add when more than one API instance runs.

**Sensitive-data flag:** this system handles financial records, government IDs,
and income documents — drives the access matrix above and mandatory legal/
privacy review before production. Technical controls alone never equal legal
compliance.

**Incident response:** contain → tell owners immediately → preserve evidence →
assess → notify per law/deadline (DPO advises) → fix and record. Credential
found in repo/web = treat as leaked: reset first, then clean.

## 9. Deployment (outline — hosting not yet chosen)

Environments: local (Docker Compose: PostgreSQL, Redis when introduced) →
staging (sandbox provider keys, sample data only) → production (separate
accounts/keys; no code or data copied between them except via release process).
Deploy from CI by lockfile install; process manager with restart-on-boot;
health endpoint checks database connectivity. **Handover at completion:**
domain, hosting, repository, and all provider accounts registered to the
owner's business accounts (never solely to a developer), credentials in the
owner's password manager, access register handed over — see Permissions &
Security Standard §§4–5.

## 10. Development Phases (summary — detail + acceptance criteria in Backlog)

Phases 1–15 as specified by the owner (discovery → architecture → database →
wireframes → backend foundation → auth/borrowers → products → applications/
approval → computation → disbursement/payment → collections/accounting →
mobile → web portals → testing/security → deployment). Each phase ends with a
deliverable the owner signs off before the next major phase starts. The
**launchable core** is deliberately sequenced first (backend, auth, products,
applications, computation, disbursement, payments) so value and learning come
before peripheral modules (adding mobile later reuses the same API).

## 11. Risks

See `Project-Discovery-and-Requirements.md` §4 (R1–R11) for the full register,
including the six-line security summary: biggest privacy risk is bulk ID/income
documents (mitigated by private storage, least-privilege access, audit);
biggest integrity risks are duplicate/fake payments and edited postings
(mitigated by idempotency, immutable records, reversals); biggest access risk
is cross-entity leakage (mitigated by mandatory entity scoping + audit);
insider fraud is mitigated by separation of duties and approval limits.

---

## 12. Module catalogue (M2 finalization — built in M5+, folders created at M5)

Each module owns its tables (Database-Design §2) and exposes services to other
modules; modules never write each other's tables directly. Cross-module effects
(disbursement → journal + notification, payment → allocation + receipt) go
through the internal event emitter only where §3's trigger applies.

| Module | Owns | Talks to |
|---|---|---|
| `identity-access` | users, sessions, OTP, roles/permissions, user_entity_roles, approval_limits | audit (all actions), notifications (security alerts) |
| `entities-branches` | organizations, branches, system_settings | identity-access (assignments) |
| `borrowers-kyc` | persons (linkage only), borrowers, addresses, employment, businesses, kyc_documents, documents, privacy_consents | cooperative (membership eligibility), applications |
| `cooperative` | cooperative_memberships | borrowers-kyc, loan products (member-only scope check) |
| `loan-products` | loan_products, loan_product_versions | applications, computation engine (terms) |
| `applications-credit` | loan_applications + status history, credit_assessments, approval_records | borrowers-kyc, loan-products, notifications |
| `loans-computation` | loan_accounts, loan_agreements, amortization_schedules, loan_restructurings; the decimal computation engine | disbursements, payments (allocations), accounting |
| `disbursements` | disbursements | loans-computation, accounting, notifications |
| `payments` | payments, payment_allocations, reconciliations, idempotency_keys, receipts | loans-computation (schedule), accounting, providers via adapters |
| `collections` | collections_cases, collection_activities | loans-computation (balances/DPD), notifications |
| `accounting` | chart_of_accounts, accounting_periods, journal_entries/lines | disbursements, payments, loans (fees/interest) |
| `notifications` | notifications + delivery via SMS/email/push adapters | all modules (events) |
| `support` | support_tickets, support_messages | borrowers-kyc |
| `reports` | read models/exports (no owned financial tables) | all modules (read-only, entity-scoped) |
| `audit` | audit_logs | all modules (interceptor) |
| `compliance` | consent/retention/complaint reporting views over owned records | borrowers-kyc, support, audit |

Planned backend tree (created at M5, not now): `apps/api/src/` →
`common/` (entity-scope helper, errors, pagination, adapters) + one folder per
module above + `app.module.ts`. Web/mobile trees are finalized at M4/M12/M13.

## 13. Endpoint inventory (planned — built per phase, OpenAPI is the live list)

All under `/api/v1`; staff routes require named permissions (§6); lists are
paged (§6). This is the M2 contract outline — exact request/response shapes are
fixed when each module is built.

| Group | Key endpoints (planned) | Notes |
|---|---|---|
| Auth | `POST /auth/register`, `POST /auth/otp/request`, `POST /auth/otp/verify`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/password/forgot`, `POST /auth/password/reset`, `POST /auth/mfa/verify` | OTP/login rate-limited; refresh rotation; generic errors |
| Borrower profile & KYC | `GET/PATCH /borrower/profile`, `…/addresses`, `…/employment`, `…/businesses`, `POST /borrower/kyc-documents`, `GET /borrower/kyc-documents` | Uploads content-validated; staff verification via admin queue |
| Cooperative | `POST /cooperative/membership-applications`, `GET /cooperative/my-membership` | Cooperative entity only; status history returned |
| Products | `GET /loan-products` (eligible-for-borrower), `GET /loan-products/:id`, `POST /loans/calculator/preview` | Preview labeled estimate; member-only products hidden from non-members |
| Applications | `POST /loan-applications`, `PATCH /loan-applications/:id` (draft), `POST /loan-applications/:id/submit`, `GET /loan-applications` (borrower: own; staff: scoped queue), `POST /loan-applications/:id/withdraw` | Status + reason history on every change |
| Credit & approvals (staff) | `POST /admin/applications/:id/credit-assessments`, `POST /admin/applications/:id/approvals`, `POST /admin/applications/:id/reject`, `POST /admin/applications/:id/request-requirements` | Limit + separation-of-duties enforced server-side |
| Loans | `GET /loans`, `GET /loans/:id` (schedule, balances), `POST /loans/:id/offer/accept`, `POST /loans/:id/offer/decline`, `GET /loans/:id/payoff-quote` | Acceptance recorded before disbursement unlocks |
| Disbursements (staff) | `POST /admin/disbursements`, `POST /admin/disbursements/:id/confirm`, `POST /admin/disbursements/:id/fail` | Authorized role only; provider reference required to confirm |
| Payments | `POST /payments` (initiate, Idempotency-Key), `GET /payments` (own history), `POST /payments/branch-collect` (cashier), `POST /webhooks/:provider` (signature-verified), `POST /admin/payments/:id/verify` (manual queue), `POST /admin/payments/:id/reverse` | Screenshot upload is an attachment, never a status |
| Collections (staff) | `GET /admin/collections-cases`, `POST /admin/collections-cases/:id/activities` | Lawful channels only; activities audited |
| Accounting & reports (staff) | `GET /admin/journal-entries`, `POST /admin/journal-entries/:id/reversals`, `GET /admin/reports/*` (portfolio, collections, income; per entity) | Posted entries immutable; reports never blend entities |
| Admin core | `GET/POST/PATCH /admin/entities`, `/admin/branches`, `/admin/users`, `/admin/roles`, `/admin/loan-products` (+`/versions`), `GET /admin/audit-logs`, `GET/PATCH /admin/settings` | Permission-named; every mutation audited |
| Support & notifications | `POST/GET /support-tickets`, `POST /support-tickets/:id/messages`, `GET /notifications`, `PATCH /notifications/:id/read` | Complaints flagged for compliance reporting |

## 14. Configuration by name only (values live in environment, never in repo)

`NODE_ENV`, `PORT`, `APP_TIMEZONE` (Asia/Manila), `DATABASE_URL`,
`DATABASE_SSL` (off by default, gated), `REDIS_URL` (from M10),
`ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET`, `MFA_ISSUER`,
`CORS_ALLOWED_ORIGINS` (explicit list, never wildcard in production),
`STORAGE_DRIVER` + object-storage keys/bucket (names per chosen provider),
`SMS_*`, `MAIL_*`, `PUSH_*` (per vendor), `PAYMENT_*` per provider (sandbox in
dev/staging, production only in production), `WEBHOOK_*` secrets per provider,
`BACKUP_*` (schedule/target per hosting decision D-21). Template file committed
as `example.env` with dummy empties at M5.

## 15. M2 open items carried forward (do not block this sign-off)

Hosting/provider choices (D-05, D-19 to D-21) are needed by M5, not M2; the
adapter interfaces above keep M2/M3 vendor-neutral. Brand inputs (D-04) are
needed by M4. Browsing/polling defaults (§3) are revisited only on volume
evidence. Nothing in §12–§14 requires a demo/prototype, so Web & UX §7
(brief-first) is not triggered until M4.
