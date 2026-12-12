# Philippine Digital Lending Platform — Database Design (Initial)

**Version:** 1.2
**Date:** 2026-12-06
**Status:** M3 finalized as documents only (owner decision 2026-12-06) — Prisma schema/migrations deferred until after the M3 sign-off / pre-M5 build step; awaiting owner sign-off
**Changelog v1.2:** Field-level catalogue for core tables (§8), key indexes (§9), status vocabularies (§10), rounding proposal for accountant sign-off (§11), migration sequence plan (§12). No schema code created. (v1.1 corrections — shared `persons` record, §2.2/§4 — were applied to this file in place; header caught up now.)
**Approval:** Owner approved v1.0 with corrections 2026-12-06 (Decision-Log D-01/D-02/D-03). Approver: Business Owner. Date: 2026-12-06. Versions approved: v1.0 set; v1.1 corrections for confirmation at M2 gate.

> Simple summary: one PostgreSQL database, properly organized into tables
> (like labeled record folders). Every borrower, loan, payment, and journal
> record carries an `entity_id` saying which business it belongs to — the
> lending company or the cooperative. Money amounts are stored exactly
> (decimal, never approximate). Posted money records are never edited;
> mistakes are corrected with a linked reversal record, so the history
> always shows what really happened.

---

## 1. Design rules (apply to every table)

1. **Entity isolation:** every entity-owned table has `entity_id` (FK → `organizations.id`),
   NOT NULL, indexed as the leading column of lookup indexes. Backend queries
   always filter by it (see Architecture §3). Global tables (permissions,
   reference data) are the only exceptions and hold no borrower/financial data.
2. **Money:** `DECIMAL(19,4)` internally for computed amounts, displayed
   rounded to centavos (₱0.01) by the documented rounding rule; rates stored
   as decimal fractions with the basis recorded (e.g., per month). The
   accountant confirms precision/rounding at approval (Decision-Log).
3. **Time:** `timestamptz` stored in UTC, displayed in Asia/Manila;
   `created_at`/`updated_at` everywhere; business dates (due dates) stored as
   `date`. No local-time ambiguity.
4. **Identity:** UUID primary keys. Natural uniques enforced by constraints,
   e.g. unique `(entity_id, loan_product code)`, unique provider reference in
   `payments` per provider, unique `(entity_id, mobile)` per borrower.
5. **Immutability:** financial postings (`payments` once successful,
   `journal_entry_lines`, disbursement confirmations, audit logs) are
   insert-only at the application level; corrections via linked reversal rows.
   Financial records are never soft-deleted.
6. **Status history:** anything with a lifecycle (applications, loans,
   payments, KYC) writes a status-history row: from/to status, actor, reason,
   timestamp. Current status is a column for querying; history is the truth.
7. **Versioned terms:** loans copy the full product terms at booking
   (`loan_product_versions` reference + snapshot), so changing a product later
   never rewrites an existing borrower's loan.
8. **No production personal data in development.** Seed data is fake and
   labeled sample. Migrations via Prisma; every schema change is a migration.

## 2. Table groups

### 2.1 Entities, people, and access

| Table | Purpose | Key fields / notes |
|---|---|---|
| `organizations` | The legal entities (lending company, cooperative) | `type` (lending_company/cooperative), legal/trade name, registration refs, status, timezone |
| `branches` | Physical branches per entity | `entity_id`, code, name, address, status; unique `(entity_id, code)` |
| `users` | Login identities — staff and borrowers | email/mobile, password hash (Argon2id),totp secret ref (staff MFA), status, last login. Role is **never** taken from request input |
| `user_sessions` | Refresh-token sessions | token hash only, expiry, device/IP, revoked_at; rotation on use |
| `otp_challenges` | SMS/email OTPs | code hash, purpose, attempts, expires_at (short TTL), consumed_at |
| `roles` | Named roles (initial list per owner spec) | global reference |
| `permissions` | Named permissions, e.g. `loans.approve` | global reference |
| `role_permissions` | Role → permissions | composite PK |
| `user_entity_roles` | Staff assignments: user × entity × role (+ optional branch scope) | This is how one person may staff both entities without blurring records; audited |
| `approval_limits` | Per user/role/entity amount ceiling + co-approver requirement | Enforced at approval step; limits changes audited |

### 2.2 Borrowers, membership, and KYC

| Table | Purpose | Key fields / notes |
|---|---|---|
| `persons` | **Shared person record (owner decision D-02, 2026-12-06)** — one human, across both entities | Minimal identity-linkage fields only: legal name, date of birth, mobile, email, `user_id` (login). Holds **no** employment, income, loan, or document data (those stay per entity). Access only via an entity borrower link — see §4 |
| `borrowers` | Borrower account **per entity**, linked to the shared person | `entity_id`, `person_id` FK, `user_id` (login); unique `(person_id, entity_id)` and `(entity_id, mobile)`. Employment/business/KYC below are per entity. See §4 |
| `borrower_addresses` | Address history | type (present/permanent/business), validity period |
| `borrower_employment` | Salaried employment | employer, role, tenure, income, verification status |
| `borrower_businesses` | Self-employed / business info | business name/type, years, monthly income, documents required per eligibility rules |
| `cooperative_memberships` | Membership application & standing (cooperative entity only) | membership number, status history, share capital (accountant-confirmed fields), eligibility for coop loans computed from status |
| `kyc_documents` | Identity/income documents | type (gov ID, income proof, etc.), private storage key, content hash, verified state, verifier, rejection reason; file content validated on upload |
| `documents` | Other files (agreements, support attachments) | owner type/id, storage key, hash; served only behind login via short-lived signed URL |
| `privacy_consents` | Consent grants/withdrawals | borrower, entity, consent version, scope (service, bureau check, marketing — separate rows), granted/withdrawn at, channel |

### 2.3 Products, applications, credit, approvals

| Table | Purpose | Key fields / notes |
|---|---|---|
| `loan_products` | Product definitions per entity | `entity_id`, code, type (salary/personal/business/microfinance/multi-purpose), eligibility scope (public / members-only), active flag |
| `loan_product_versions` | Immutable versioned terms | amount min/max, interest method (flat/diminishing), rate + basis, term range, frequency, fees, late-charge rule, docs required, approval hierarchy ref, disbursement methods; effective-from/to |
| `loan_applications` | Applications | `entity_id`, borrower, product version, amount, purpose, status (+ history table below), computed estimates snapshot |
| `application_status_history` | Audit of every status change | from/to, actor (user or system), reason, timestamp |
| `credit_assessments` | Repayment-capacity evaluation | income used, ratios, rule-set version, result/recommendation, analyst, bureau-check reference if adopted (vendor decision pending) |
| `approval_records` | Approval steps | step order, approver, limit check result, decision, reason; enforced: approver ≠ application creator/loan officer of record |

### 2.4 Loans, schedules, disbursement

| Table | Purpose | Key fields / notes |
|---|---|---|
| `loan_accounts` | Booked loans (the servicing record) | application, product version snapshot ref, principal, terms frozen, status, disbursement ref, maturity |
| `loan_agreements` | Generated agreement documents | document ref + hash, terms version, borrower acceptance timestamp/channel, staff release ref |
| `amortization_schedules` | One row per installment | due date, principal due, interest due, fees due, total due, amounts paid (derived from allocations), status (open/partial/paid/overdue), days-past-due computed |
| `disbursements` | Money-out instructions & confirmations | method (bank/e-wallet/branch cash), destination (masked), provider reference, initiated_by, confirmed_by, status, confirmation evidence; unique provider ref |
| `loan_restructurings` | Rescheduled loans | old vs new schedule refs, approver, reason; original schedule retained, never overwritten |

### 2.5 Payments and reconciliation

| Table | Purpose | Key fields / notes |
|---|---|---|
| `payments` | Every payment attempt/result | `entity_id`, borrower/loan (loan may be null until allocated), channel/provider, provider transaction id, **unique `(provider, provider_txn_id)`**, amount, status (pending/processing/successful/failed/reversed/refunded/for_verification), idempotency key unique, raw webhook reference |
| `payment_allocations` | How each successful payment splits | payment → schedule installment → principal/interest/fees amounts, allocation-rule version. Sum of allocations = payment amount, enforced by transaction checks |
| `payment_reconciliations` | Daily/provider reconciliation runs | provider, period, matched/unmatched counts and amounts, resolver, resolution notes |
| `idempotency_keys` | Duplicate protection (API + webhooks) | key, endpoint/provider, request hash, response ref, expiry |
| `receipts` | Borrower receipts | payment ref, official-receipt numbering per accountant/policy, document ref |

### 2.6 Collections, accounting, support, audit

| Table | Purpose | Key fields / notes |
|---|---|---|
| `collections_cases` | Delinquency cases | loan, bucket (e.g., current/1–30/31–60… DPD — values owner-confirmed), assigned officer, status |
| `collection_activities` | Lawful contact attempts & outcomes | channel, outcome, next action; employer/contact-shaming fields do not exist by design |
| `chart_of_accounts` | GL accounts per entity (or mapping to external GL — decision pending) | entity, code, type; owned by accountant |
| `accounting_periods` | Open/closed months per entity | closed period = no postings, corrections in next open period via reversal |
| `journal_entries` | Posted journals | entity, period, source type/id (disbursement/payment/fee/adjustment), narration, posted_by; immutable |
| `journal_entry_lines` | Debit/credit lines | account, debit, credit; entry balances checked (sum debit = sum credit) |
| `journals_reversals` | (pattern) reversal entries link `reverses_entry_id` on `journal_entries` | No separate table needed — reversal is a normal entry pointing back |
| `notifications` | In-app notification records | borrower/user, entity, type, read_at; push/email/SMS delivery attempts logged separately by adapter |
| `support_tickets` + `support_messages` | Support & complaints | category (incl. complaint), SLA timestamps, handling trail; complaint flag available for regulator reporting |
| `audit_logs` | Append-only who-did-what | entity, actor, action, record type/id, before/after (masked), IP, timestamp; DB privileges deny UPDATE/DELETE |
| `system_settings` | Per-entity configuration | entity-or-global scope, key, value; changes audited; secrets never stored here |

## 3. Core relationships (text diagram)

```
organizations ─┬─ branches
               ├─ persons (shared, D-02) ─ borrowers (per entity) ─┬─ addresses / employment / businesses
               │             ├─ cooperative_memberships (coop entity)
               │             ├─ kyc_documents, privacy_consents
               │             └─ loan_applications ─ credit_assessments
               │                                  └─ approval_records
               ├─ loan_products ─ loan_product_versions ─┐ (snapshot)
               ├─ loan_accounts ─┬─ amortization_schedules │
               │                 ├─ disbursements          │
               │                 └─ loan_agreements        │
               ├─ payments ─ payment_allocations ──────────┘ (to schedule lines)
               ├─ collections_cases ─ collection_activities
               └─ journal_entries ─ journal_entry_lines ─ chart_of_accounts
users ─ user_sessions / otp_challenges
users ─ user_entity_roles ─ organizations/roles ─ role_permissions ─ permissions
every lifecycle table ─ *_status_history / audit_logs
```

## 4. One person, two entities — DECIDED design (owner D-02, 2026-12-06)

The owner chose **Option B: one shared person record, per-entity borrower
accounts** (over the architect's initial recommendation of A). The options
considered were: A — separate borrower record per entity (strictest
separation, person registers twice); B — shared person (one identity, but
privacy duties are harder). Adopted safeguards, which are part of the design,
not optional extras:

1. `persons` holds only identity-linkage data (name, birth date, mobile,
   email, login). No employment, income, documents, or loan data ever go here.
2. Everything financial and evaluative (KYC documents, employment/business,
   membership, applications, loans, payments, journals) keys off
   `borrowers.id` **per entity** — the two ledgers and rule sets never meet.
3. A staff member can see a `persons` row only through a borrower link in an
   entity they are assigned to (`user_entity_roles`). There is no "search all
   persons" screen for entity staff. Super Administrator access is audited.
4. Cross-entity visibility of loans/balances defaults to **none**: cooperative
   staff cannot see lending-company loans and vice versa, even for the same
   person, unless a future counsel-approved policy (D-14) says otherwise.
5. Duplicate/fraud detection (same mobile/ID across entities) runs on the
   shared identity fields only, and its results are handled inside each entity.
6. **Legal precondition:** counsel must confirm the lawful basis and consent
   wording for this sharing between the two entities (Decision-Log D-14)
   before M6 builds it. If counsel advises against sharing, the fallback is
   Option A — the schema supports it by simply not linking `person_id` across
   entities, without touching financial history.

## 5. Computation and posting rules the schema must support

- Schedule generation is deterministic from the frozen product version:
  method (flat/diminishing), frequency (weekly/semi-monthly/monthly), term,
  fees, and rounding rule are all stored inputs; regenerate = new version,
  never overwrite a booked schedule silently.
- Partial/advance payments allocate by the approved waterfall rule
  (Decision-Log) into `payment_allocations`; schedule "paid" amounts are sums
  of allocations, so balances can always be re-derived and audited.
- Early settlement: payoff quote computed as of a date (principal balance +
  accrued interest per policy + rebate per approved method − payments held),
  stored as a quote record when issued.
- Every successful money event (disbursement, payment, fee, reversal) posts a
  balanced journal entry in the same database transaction.

## 6. Access matrix

The signable role × data matrix is in `System-Design-and-Architecture.md` §5.1.
Database-level enforcement additions: least-privilege app DB user (not admin);
audit/schedule/journal tables deny UPDATE/DELETE to the app user; entity
filtering enforced in the data-access helper and verified by integration
tests that attempt cross-entity reads and expect denial. Shared-person rule
(D-02): `persons` has no `entity_id`; it is reachable only through a
`borrowers` link of an entity the caller is assigned to — the scoped helper
enforces this path, and integration tests must prove a cooperative-only user
cannot enumerate `persons` or see the same person's lending-company borrower
row (and vice versa).

## 7. Seeds, migrations, backups

Prisma migrations checked in; seeds contain only fake, labeled sample data
(sample products, roles/permissions, one sample entity pair, demo staff).
No production borrower data, ever, in dev/staging seeds. Backups: scheduled
automated + restore tested before go-live (recovery targets are an owner
decision — Discovery item 23).

---

## 8. Field catalogue — core tables (M3, documents only)

Conventions: `id` UUID PK; `created_at`/`updated_at` timestamptz NOT NULL;
money `DECIMAL(19,4)` unless noted; rates decimal fraction + `rate_basis` text
enum (§10); `entity_id` UUID NOT NULL FK + index on every scoped table;
deleted_at is **not** used on financial/audit tables.

| Table | Core fields (beyond id/timestamps) |
|---|---|
| `persons` | `user_id` UNIQUE FK, `legal_name`, `date_of_birth` date, `mobile`, `email` (unique where present), `identity_verified` boolean + `verified_at`. No entity_id (§4) |
| `borrowers` | `entity_id`, `person_id` FK, UNIQUE(`person_id`,`entity_id`), UNIQUE(`entity_id`,`mobile`), `status`, `default_address_id` nullable |
| `users` | `email` UNIQUE nullable, `mobile` UNIQUE nullable (at least one present), `password_hash`, `mfa_secret_enc` nullable (staff), `status`, `last_login_at` |
| `loan_products` | `entity_id`, `code`, UNIQUE(`entity_id`,`code`), `type`, `audience` (public/members_only), `is_active` |
| `loan_product_versions` | `loan_product_id` FK, `version_no`, UNIQUE(`loan_product_id`,`version_no`), `min_amount`, `max_amount`, `interest_method` (flat/diminishing), `interest_rate`, `rate_basis`, `term_min_months`, `term_max_months`, `payment_frequency`, `processing_fee` (amount or % kind + value), `other_charges` jsonb (itemized, counsel-approved codes only), `late_charge_rule` jsonb nullable, `required_documents` jsonb, `approval_hierarchy` jsonb, `disbursement_methods` jsonb, `effective_from`, `effective_to` nullable |
| `loan_applications` | `entity_id`, `borrower_id`, `loan_product_version_id`, `amount_requested`, `purpose`, `status` (§10), `submitted_at`, `closed_at` nullable; status history in `application_status_history` (`application_id`, `from_status`, `to_status`, `actor_user_id` nullable=system, `reason`, `created_at`) |
| `credit_assessments` | `loan_application_id`, `assessor_user_id`, `monthly_income_used`, `debt_to_income` decimal, `rule_set_version`, `result` (recommendation enum), `notes`; bureau reference nullable until D-17 decided |
| `approval_records` | `loan_application_id`, `step_no`, `approver_user_id`, `decision` (approved/rejected/returned), `limit_at_decision`, `within_limit` boolean, `reason`, `created_at`; DB/app check: approver ≠ application creator |
| `loan_accounts` | `entity_id`, `loan_application_id` UNIQUE, `borrower_id`, `loan_product_version_id` (frozen terms), `principal`, `interest_method` + `interest_rate` snapshot, `status` (§10), `booking_date`, `maturity_date`, `disbursed_at` |
| `amortization_schedules` | `loan_account_id`, `installment_no`, UNIQUE(`loan_account_id`,`installment_no`), `due_date`, `principal_due`, `interest_due`, `fees_due`, `total_due` (= sum, check), `status` (open/partial/paid/overdue/waived-by-restructure) |
| `payments` | `entity_id`, `borrower_id`, `loan_account_id` nullable until allocated, `provider`, `provider_txn_id`, UNIQUE(`provider`,`provider_txn_id`), `idempotency_key` UNIQUE, `amount`, `channel`, `status` (§10), `webhook_event_id` UNIQUE nullable, `verified_at`, `verified_by` nullable (manual path), `raw_payload_ref` |
| `payment_allocations` | `payment_id`, `amortization_schedule_id`, `principal_alloc`, `interest_alloc`, `fees_alloc`, `allocation_rule_version`; CHECK sums ≥ 0; app transaction enforces Σ allocations = payment amount for successful payments |
| `disbursements` | `entity_id`, `loan_account_id`, `method`, `destination_masked`, `amount`, `provider`, `provider_ref` UNIQUE nullable-until-confirmed, `status` (§10), `initiated_by`, `confirmed_by` nullable, `confirmed_at` |
| `journal_entries` | `entity_id`, `accounting_period_id`, `source_type`, `source_id`, `reverses_entry_id` nullable FK, `narration`, `posted_by`, `posted_at`; immutable |
| `journal_entry_lines` | `journal_entry_id`, `account_id`, `debit`, `credit`, CHECK NOT (debit>0 AND credit>0), CHECK (debit>0 OR credit>0); entry balance enforced in posting transaction |
| `audit_logs` | `entity_id` nullable (platform actions), `actor_user_id`, `action`, `subject_type`, `subject_id`, `before`/`after` jsonb **masked** (no secrets/full IDs), `ip_address`, `created_at`; no updated_at — append-only |

Non-core tables (§2 lists) follow the same conventions when built; their fields
are finalized in their milestone (M6 borrowers/KYC detail, M11 collections/
accounting detail) without changing the rules above.

## 9. Key indexes (beyond PK/UNIQUE constraints)

Leading `entity_id` on: borrowers(`entity_id`,`status`), applications
(`entity_id`,`status`,`submitted_at`), loan_accounts(`entity_id`,`borrower_id`,
`status`), schedules(`loan_account_id`,`due_date`), payments(`entity_id`,
`status`,`created_at`), disbursements(`entity_id`,`status`), journals
(`entity_id`,`posted_at`), audit(`entity_id`,`subject_type`,`subject_id`),
notifications(`borrower_id`,`read_at`), collections cases(`entity_id`,`bucket`,
`assigned_to`). Exact names are set in migrations.

## 10. Status vocabularies (proposed — owner/accountant confirm at gates)

- **Application:** exactly the owner's list (Draft … Expired); every change via
  status history (§8).
- **Loan account:** `active`, `closed_paid`, `closed_restructured`, `written_off`
  — delinquency is **not** a loan status; it is computed from schedule DPD and
  shown in collections buckets (owner-confirmed bucket values, D-11).
- **Payment:** pending, processing, successful, failed, reversed, refunded,
  for_verification (owner list).
- **Disbursement:** prepared, initiated, confirmed, failed, returned.
- **KYC document:** uploaded, in_review, verified, rejected (+reason), expired.
- **Membership:** applied, in_review, approved, declined, suspended, withdrawn.
- **Journal:** posted, reversed-by-link (period state separately: open/closed).

## 11. Rounding proposal (needs accountant sign-off — D-07)

Compute each installment with exact decimal arithmetic; round interest and fee
components **half-up to centavos** per installment; put any rounding remainder
on the **final installment's principal component**, so schedule totals always
equal principal + total interest + total fees exactly. Early-settlement and
partial-payment allocation formulas remain D-07 (accountant worked examples are
the test oracle in M9). This proposal changes nothing until the accountant signs.

## 12. Migration sequence plan (documents only — no migrations created in M3)

When the build step runs (after M3 sign-off, before/at M5): (1) enums/extensions
+ `organizations`, `branches`, `users`, RBAC tables; (2) `persons`, `borrowers`
+ profile/KYC/consent tables; (3) products + versions; (4) applications +
history + credit/approvals; (5) loan accounts + schedules + agreements;
(6) disbursements; (7) payments + allocations + idempotency + receipts;
(8) collections; (9) accounting (accounts, periods, journals); (10) notifications,
support, audit, settings. Each migration: up + down, constraints from §8, seeds
only in the seed step (fake, labeled). Executable cross-entity integration tests
(§6) land with step (2) and grow per step.
