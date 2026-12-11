# Philippine Lending Marketplace — Database Design (Initial)

**Version:** 1.1
**Date:** 2026-12-06
**Status:** Approved for the M5 foundation by owner 2026-12-06 (Decision-Log gate); accountant review of §5 rounding/allocation still open. Core Prisma schema landed at `apps/api/prisma/schema.prisma` (client generated); migrations + remaining module models land per §11 when the database is provisioned. The sandbox in-memory store mirrors these shapes with embedded arrays where the target schema uses child tables.
**Companions:** `System-Design-and-Architecture.md` §5 · `Regulatory-Design-and-Compliance.md` §6 (schema implications) and §9 (access matrix) · `Decision-Log.md`
**Standards read:** Index v1.7, Design & Architecture v1.2, Coding v1.0, Documentation v1.0.

---

## 1. Design rules (apply to every table)

1. **Entity isolation:** every entity-owned table carries `entity_id` (FK → `organizations.id`), NOT NULL, as the leading column of lookup indexes. All queries go through an entity-scoped helper — a missed filter is a cross-entity data leak. Only global reference tables (permissions, reference data) lack `entity_id`, and they hold no personal/financial data.
2. **Money:** `DECIMAL(19,4)` internally, displayed rounded to centavos by the documented rounding rule (§5); rates stored as decimal fractions with basis recorded (e.g., per month). Accountant confirms precision/rounding at the gate.
3. **Time:** `timestamptz` in UTC, displayed Asia/Manila; `created_at`/`updated_at` everywhere; business due dates as `date`.
4. **Identity:** UUID PKs; natural uniques by constraint — `(entity_id, code)` products, `(provider, provider_txn_id)` payments, `(entity_id, mobile)` per borrower/lender account, `(person_id, entity_id)` borrower links.
5. **Immutability:** financial postings, disbursement confirmations, disclosure statements and audit logs are insert-only at app level (DB privileges deny UPDATE/DELETE on audit); corrections via linked reversal rows; financial records never soft-deleted.
6. **Status history:** every lifecycle (application, loan, payment, KYC, complaint, listing) writes history rows (from/to, actor, reason, timestamp). Current status is a column; history is the truth.
7. **Versioned terms:** loans snapshot the full product terms at booking (`product_terms_version` ref + frozen `disclosure_statement`); later product changes never rewrite existing loans.
8. **No real personal data in dev/seed:** seeds are fake and labeled SAMPLE. Every schema change is a Prisma migration.
9. **Counterparty of record:** every loan/listing names exactly one licensed `entity_id`; lender participations hang off listings and never become the borrower-facing lender (REG-D01 gate).

## 2. Table groups

### 2.1 Entities, licensing, OLP registry
| Table | Purpose / key fields |
|---|---|
| `organizations` | Legal entities: SEC LC/FC (type pending REG-D01), cooperative (deferred). Legal/trade name, registration refs, status, timezone. |
| `entity_licenses` | CA number, SEC reg. no., capital tier, validity, status (active/suspended/revoked) — drives REG-01 gates and license display. |
| `olp_registrations` | Brand/OLP name, app ids, domains, store links, SEC disclosure date, 60-month lock-in end, status (active/delisted/retired). Counter checked against capital tier (max 5). |
| `branches` | Per-entity branches; unique `(entity_id, code)`. |

### 2.2 People, access, consent
| Table | Purpose / key fields |
|---|---|
| `persons` | Minimal shared identity linkage ONLY (legal name, DOB, mobile, email, login ref). No employment/income/document/loan data. Reachable only via an entity link (see §3). Shared-record legality for the cooperative phase: counsel (REG-D07/D-14 lineage). |
| `users` | Logins (staff/borrower/lender): Argon2id hash, MFA ref (staff), status. Role NEVER from request input. |
| `user_sessions`, `otp_challenges` | Refresh-token hashes/expiry/revocation; OTP hashes, attempts, short TTL. |
| `roles`, `permissions`, `role_permissions` | Named permissions (`loans:approve`, `privacy:breach:edit`, `pricing:activate`…). |
| `user_entity_roles` | Staff user × entity × role (+branch scope), audited. |
| `approval_limits` | Per user/role/entity ceilings + co-approver thresholds; changes audited. |
| `borrowers`, `lenders` | Per-entity accounts linked to `persons`; unique `(person_id, entity_id)`. Lender rows carry KYC/source-of-funds status (production gated by REG-D01). |
| `privacy_consents` | Per-purpose grants/withdrawals (service, bureau, marketing, device permissions), notice version, channel, timestamps. |
| `privacy_requests` | Rights requests (access/rectify/erase/block/port/object): identity-verification state, SLA timers, outcome. |

### 2.3 KYC, credit, products, disclosure
| Table | Purpose / key fields |
|---|---|
| `borrower_addresses`, `borrower_employment`, `borrower_businesses` | Per-entity profile facts with verification status. |
| `kyc_documents` | Type, private storage key, content hash, verified/rejected state + reason, verifier. Content validated on upload (magic bytes). |
| `documents` | Other files behind login via short-lived signed URLs. |
| `merchants` | Item suppliers: registration/permit refs, payout account (masked), qualification status. |
| `loan_products` + `loan_product_versions` | Per-entity products; immutable versions: amount/term ranges, interest method (REG-D02), rate+basis, fees, late rule, MC 14 coverage class + reason, cooling-off flag (REG-D04), eligibility scope (public/member-only), effective dates. |
| `disclosure_statements` | Frozen RA 3765 computation per offer: amounts, finance charge ₱, EIR, schedule ref, hash, borrower acknowledgment timestamp/channel. |
| `loan_applications` + `application_status_history` | Application, product version, purpose, status, estimates snapshot; full history. |
| `affordability_assessments` | Income/debts/expenses used, capacity result, rule-set version, decline reason codes, appeal state, bureau ref if adopted. |
| `approval_records` | Steps, approver, limit check, decision+reason; approver ≠ creator enforced. |

### 2.4 Marketplace: listings, items, loans
| Table | Purpose / key fields |
|---|---|
| `listings` | Cash or item funding opportunities under an entity: amount sought, funded-to-date (derived), term, risk label, moderation status (pending/active/suspended). |
| `lender_participations` | Funder allocation per listing (amount, timestamp, status). Exists in schema now; feature-flagged off until REG-D01 signed. |
| `catalog_items` | Item, category (Gadgets/Appliances), cash price, specs, stock, merchant ref, status. |
| `item_financings` | Item loan: cash price, down payment, amount financed, disclosure ref, chattel/ownership record, ownership-transfer date/event. |
| `loan_accounts`, `amortization_schedules`, `loan_agreements` | Booked loans with frozen terms; per-installment principal/interest/fees/due, paid derived from allocations, DPD computed; agreement doc ref+hash+acceptance. |
| `disbursements` | Money-out: method, masked destination, provider ref (unique), initiated/confirmed by, status. Merchant payouts are disbursements with item refs. |

### 2.5 Payments and reconciliation
| Table | Purpose / key fields |
|---|---|
| `payments` | Attempts/results: unique `(provider, provider_txn_id)`, idempotency key unique, amount, status (pending/processing/successful/failed/reversed/refunded/for_verification). Screenshot uploads are documents, never payments. |
| `payment_allocations` | Split per successful payment → schedule rows; sum enforced = payment amount. |
| `payment_reconciliations` | Provider/day runs: matched/unmatched counts+amounts, resolver. |
| `receipts` | Borrower receipts with accountant-approved numbering. |

### 2.6 Collections, complaints, privacy ops, accounting, audit
| Table | Purpose / key fields |
|---|---|
| `collections_cases` + `collection_activities` | Delinquency buckets (owner-confirmed DPD bands), officer, template id used, channel/outcome. Contacts are borrower (+named guarantor/co-maker) only — no contact-list table exists. |
| `complaints` (FCPAM) | Category, ack/resolve timers (2bd/30d), disputed-charge suspension flag, escalation, root-cause tags; status history. |
| `tpsp_registry`, `tpsp_agents` | Collection/marketing third parties + agent registered mobile numbers (SEC-disclosable). |
| `breach_incidents` | Knowledge timestamp (72h clock), scope, subjects/records affected, NPC/subject notification records, full-report state, ASIR flag. |
| `chart_of_accounts`, `accounting_periods`, `journal_entries`, `journal_entry_lines` | Per-entity GL (or external-GL mapping — accountant decision), closed-period posting lock, balanced immutable journals; reversals link back. |
| `notifications` | In-app records; SMS/email/push attempts via adapters. |
| `audit_logs` | Append-only: entity, actor, action, record, masked before/after, IP, timestamp. |
| `system_settings`, `retention_policies`, `legal_holds` | Per-entity config (audited; no secrets); counsel-set retention per record class + disposal/hold state. |
| `coop_memberships`, `share_capital_ledger`, `dosri_links` | **Deferred phase** (schema reserved): membership status, share subscriptions, patronage/interest allocations, related-party flags. Feature-gated; no coop loans can book while the module is off. |

## 3. One person, two entities (deferred-phase decision)

The previous project decided one shared `persons` identity record with strictly per-entity financial data (owner D-02 there). For this marketplace that choice is **carried as a proposal, not a decision**: SEC phase needs no cross-entity sharing; before the cooperative phase, counsel must confirm the lawful basis + consent design (REG-D07). Until then: `persons` holds linkage fields only; staff reach a person solely through their own entity's borrower/lender link; cross-entity loan visibility defaults to none; integration tests must prove the wall (SEC records invisible to coop-scoped roles and vice versa).

## 4. Core relationships (text)

```
organizations ─< entity_licenses, olp_registrations, branches
persons ─< borrowers/lenders (per entity) ─< kyc_documents, privacy_consents, privacy_requests
borrowers ─< loan_applications ─< affordability_assessments, approval_records, application_status_history
loan_products ─< loan_product_versions ─< disclosure_statements ─< loan_accounts
loan_accounts ─< amortization_schedules, disbursements, item_financings ─< catalog_items/merchants
listings ─< lender_participations        payments ─< payment_allocations ─< amortization_schedules
complaints / breach_incidents / collections_* ── entity-scoped, linked to persons/loans
audit_logs ← every admin mutation        journal_entries ─< journal_entry_lines
```

## 5. Computation and rounding proposal (accountant sign-off required)

Interest method per REG-D02 (outstanding-balance TILA method is the default design; flat only if counsel confirms permissible for the entity). Allocation order and early-settlement rebate are accountant-confirmed formulas with worked examples as engine tests. Rounding proposal: compute in `DECIMAL(19,4)`; round each installment to centavos with the final installment absorbing residual (documented in the disclosure); EIR solved by the discounted-cash-flow definition in MC 14. Screenshot payments never allocate; only verified `successful`/`for_verification→verified` payments post.

## 6. Access matrix

Signable matrix lives in Regulatory Design §9 (borrower/lender/credit/compliance/DPO/MLRO/auditor/coop committee). DB-level enforcement: app roles connect as least-privilege user (no DDL at runtime); audit tables deny UPDATE/DELETE to the app user; document storage is private with short-lived signed URLs only.

## 7. Status vocabularies (proposed — confirm at gates)

Applications: `draft → submitted → docs_checking → under_review → offer_issued → accepted/declined/expired | approved → disbursed | rejected`. Loans: `active → paid | restructured | written_off` (write-off authority REG-D08 lineage). Payments: §2.5 set. KYC docs: `pending/verified/rejected`. Listings: `pending/active/suspended/fully_funded/closed`. Complaints: `received → acknowledged → in_investigation → resolved/escalated` (+suspension flag). Privacy: `received → acknowledged → in_progress → completed/refused_with_reason`. Breach steps per Regulatory §7.4.

## 8. Indexes (beyond PK/UNIQUE)

Leading `entity_id` on all lookup indexes; `(entity_id, status, created_at)` queues; `(entity_id, person_id)` links; `(provider, provider_txn_id)` unique; `(entity_id, borrower_id, due_date)` schedules; `(entity_id, status)` timer scans for complaint/privacy/breach clocks; GIN/trigram only if search volume is proven.

## 9. Migrations, seeds, backups

Initial migration SQL is generated and schema-validated (`apps/api/prisma/migrations/20261206000000_init/` via `migrate diff --from-empty`, no database needed), and the module-model expansion migration is generated too (`20261206010000_module_models/`, diffed from the preserved baseline schema); applying them waits for provisioning. Prisma migrations per change (reviewed, reversible where safe); seed = fake SAMPLE data only (mirrors prototype datasets); backup + restore tested before go-live (`scripts/backup-drill.mjs`); retention/disposal jobs-created tables from day one so counsel-set periods (REG-D10) apply without schema surgery.

## 10. Field catalogue — core tables (M3, v1.1)

Target PostgreSQL shapes. Conventions: `id uuid PK`, `created_at`/`updated_at timestamptz` on mutable tables, money `DECIMAL(19,4)` stored from centavo-exact inputs, enums as `text` CHECKs or native enums matching the Prisma schema. Sandbox-store equivalents embed some child collections as arrays (noted †) until the store swap.

### 10.1 Entities, licensing, access
- **organizations**: `id`, `legal_name text NN`, `type enum(lending_company|financing_company|cooperative) NN`, `status enum(sandbox|active|suspended|deferred)`, `timezone text NN default Asia/Manila`, `complaints_email`, `support_phone`.
- **entity_licenses**: `entity_id FK NN`, `regulator enum(SEC|CDA) NN`, `registration_number text NN`, `certificate_number text NN`, `capital_tier_peso decimal`, `status enum(...)`, `effective_at`, `expires_at`; UNIQUE(entity_id, regulator).
- **olp_registrations**: `entity_id FK NN`, `brand_name text NN`, `app_id`, `domains text[]`, `store_links text[]`, `disclosure_date date NN`, `lock_in_ends_at date NN`, `status enum(sandbox_only|registered|delisted|retired)`; UNIQUE(entity_id, brand_name); app-level counter ≤5 active per entity.
- **users**: `email text UNIQUE nullable`, `mobile text UNIQUE nullable`, `display_name text NN`, `password_hash text` (Argon2id/scrypt format), `totp_secret text` (encrypted at rest in production), `totp_enabled_at`, `failed_login_attempts int`, `login_locked_until`, `status enum(active|suspended)`.
- **roles / permissions / role_permissions**: reference data; `role_permissions` PK(role_id, permission_id).
- **user_entity_roles**: `user_id FK`, `entity_id FK`, `role_id FK`, `branch_id nullable`; UNIQUE(user_id, entity_id, role_id).
- **approval_limits**: `entity_id FK`, `role_code text NN`, `max_amount_peso decimal NN`, `co_approval_threshold_peso decimal nullable`; UNIQUE(entity_id, role_code). (SAMPLE seeds until D-09.)
- **user_sessions**: `user_id FK`, `refresh_token_hash text UNIQUE`, `expires_at NN`, `revoked_at`, `rotated_from_id`.
- **otp_challenges**: `mobile text NN`, `code_hash text NN`, `purpose text NN`, `attempts int`, `expires_at NN`, `consumed_at`; INDEX(mobile, purpose, created_at).

### 10.2 People, KYC, consents, privacy
- **persons**: `user_id FK UNIQUE nullable`, `legal_name NN`, `date_of_birth date`, `mobile`, `email`; no financial/document fields (§3 wall).
- **accounts**: `entity_id FK NN`, `person_id FK NN`, `type enum(borrower|lender)`, `status enum(pending_verification|active|suspended)`; UNIQUE(person_id, entity_id, type).
- **kyc_documents**: `entity_id FK`, `person_id FK`, `account_id FK nullable`, `doc_type enum(gov_id|selfie|proof_of_income|proof_of_address|business_permit|other)`, `file_name`, `content_type enum(image/png|image/jpeg|application/pdf)`, `size_bytes int`, `content_hash text NN`, `storage_key text NN` (private bucket), `status enum(pending|verified|rejected)`, `rejection_reason`, `reviewed_by_user_id`, `reviewed_at`.
- **privacy_consents** (append-only): `entity_id`, `person_id`, `purpose enum(service|bureau|marketing|device_permissions)`, `granted bool NN`, `notice_version text NN`, `source text`.
- **privacy_notices**: PK(entity_id, version), `title`, `body`, `effective_at`; current = latest effective per entity.
- **privacy_requests**: `entity_id`, `person_id`, `requester_user_id`, `type enum(access|rectification|erasure|portability|objection)`, `status enum(received|acknowledged|in_progress|completed|refused)`, `message`, `outcome_note`, `received_at`, `due_at` (SLA timer), `acknowledged_at`, `completed_at`.
- **breach_incidents**: `entity_id`, `title`, `summary`, `subjects_affected int`, `detected_at` (72h clock start), `created_by_user_id`; child **breach_incident_steps**†: `incident_id FK`, `step_key`, `label`, `completed_at`; UNIQUE(incident_id, step_key).
- **processed_webhook_events**: `event_id text PK`, `provider text NN`, `received_at` — dedupe ledger added by the webhook slice; must enter the Prisma schema at expansion (§11).

### 10.3 Products, pricing, applications
- **products**: `entity_id FK`, `code text NN`, `name text NN`, `kind enum(cash|item)`, `status`; UNIQUE(entity_id, code).
- **product_terms_versions**: `product_id FK`, `entity_id FK`, `version_label`, `min_amount_peso decimal NN`, `max_amount_peso decimal NN`, `allowed_terms_months int[] NN`, `interest_method enum(outstanding_balance|flat)`, `nominal_monthly_rate_percent decimal`, `fee_percent decimal`, `late_penalty_monthly_percent decimal`, `status enum(draft|active|superseded)`, `effective_from`; partial unique: one `active` per product.
- **disclosure_statements** (immutable): `entity_id`, `person_id`, `product_id`, `terms_version_id`, `amount_peso decimal`, `months int`, `finance_charge_peso decimal`, `total_payable_peso decimal`, `nir_monthly_percent decimal`, `eir_monthly_percent decimal`, `monthly_payment_peso decimal`, `coverage_covered bool`, `coverage_reason text`, `caps_allowed bool`, `content_hash text NN` (SHA-256 of canonical core JSON), `acknowledged_at`; child **disclosure_schedule_rows**†: `disclosure_id FK`, `index int`, `due_date date`, `principal_due`, `interest_due`, `fee_due`, `total_due decimal`.
- **loan_applications**: `entity_id`, `person_id`, `created_by_user_id`, `product_id`, `terms_version_id`, `amount_peso`, `months`, `purpose`, `status enum(draft|submitted|offer_ready|approved|rejected|appeal_review)`, `quote_snapshot jsonb` (monthly/total/finance/EIR at draft), `disclosure_id FK nullable`, `affordability_assessment_id FK nullable`, `rejection_reason`.
- **application_status_history** (append-only): `application_id FK`, `entity_id`, `from_status nullable`, `to_status`, `actor_user_id`, `actor_label`, `reason`.
- **affordability_assessments**: `application_id FK`, `entity_id`, income/debts/expenses/disposable/monthly_payment `decimal`, `result enum(pass|fail)`, `reason_codes text[]`, `rule_set_version text`.
- **approval_records** (append-only): `application_id FK`, `entity_id`, `step_order int`, `approver_user_id`, `decision enum(approved|rejected)`, `reason`, `amount_peso`, `limit_check jsonb` {allowed, requiresCoApproval, limitPeso}.

### 10.4 Loans, disbursements, payments
- **loan_accounts**: `entity_id`, `application_id FK UNIQUE`, `person_id`, `product_id`, `terms_version_id`, `disclosure_id FK`, `principal_peso decimal`, `months int`, `status enum(pending_disbursement|active|paid)`, `disbursed_at`; schedule rows live on the disclosure and are copied to **loan_schedule_rows**† at booking (`loan_account_id FK`, same shape as disclosure rows) so servicing survives disclosure archival.
- **disbursements**: `entity_id`, `kind enum(loan|merchant_payout|lender_withdrawal)`, `loan_account_id FK nullable`, `item_financing_id FK nullable`, `amount_peso decimal`, `method enum(gcash|maya|bank)`, `destination_masked text`, `provider_ref text` (unique per provider), `status enum(pending|confirmed|failed)`, `initiated_by_user_id`, `confirmed_by_user_id`, `confirmed_at`.
- **payments**: `entity_id`, `loan_account_id FK`, `person_id`, `amount_peso decimal`, `channel enum(gcash|maya|bank)`, `provider_ref text`, `idempotency_key text UNIQUE`, `status enum(pending|successful|failed|reversed)`, `completed_at`; UNIQUE(provider, provider_ref) once a provider column lands with adapter expansion (sandbox refs are `SBX-…`).
- **payment_allocations**† (child of payments): `payment_id FK`, `schedule_index int`, `principal_peso`, `interest_peso`, `fee_peso decimal`; app-enforced: Σallocations = payment amount for `successful` rows.

### 10.5 Items, complaints, collections, audit
- **merchants**: `entity_id`, `name`, `permit_ref`, `payout_account_masked`, `status`.
- **catalog_items**: `entity_id`, `merchant_id FK nullable`, `name`, `category enum(Gadgets|Appliances)`, `cash_price_peso decimal`, `stock int CHECK ≥0`, `status`.
- **item_financings**: `entity_id`, `person_id`, `catalog_item_id FK`, `application_id nullable`, `loan_account_id nullable`, `disclosure_id nullable`, `cash_price_peso`, `amount_financed_peso`, `months`, `status enum(pending_delivery|delivered|owned)`, `delivered_at`, `ownership_transferred_at`.
- **complaints**: `entity_id`, `person_id nullable`, `category`, `message`, `status enum(received|acknowledged|in_investigation|resolved|escalated)`, `suspended_charges bool`, `received_at`, `ack_due_at`, `resolve_due_at`, `acknowledged_at`, `resolved_at`, `resolution_note`; INDEX(entity_id, status, ack_due_at).
- **collection_cases**: `entity_id`, `loan_account_id FK`, `bucket text` (current|1-30|31-60|61-90|90+), `assigned_to_user_id nullable`, `status enum(open|closed)`; one open case per loan (partial unique).
- **collection_activities** (append-only): `case_id FK`, `entity_id`, `channel enum(sms|email|push|call)`, `template_code text` (allowlist enforced in DTO/service), `outcome`, `actor_user_id`. No contact/target fields by design.
- **audit_logs** (append-only): `entity_id nullable FK`, `actor_user_id nullable`, `actor_label`, `action`, `record_type`, `record_id nullable`, `metadata jsonb` (masked; never secrets/full IDs), `created_at`; INDEX(entity_id, created_at). App DB user: no UPDATE/DELETE.
- **listings / lender_participations** (M12, REG-D01-gated): schema reserved in §2.4; no rows created until the gate clears.

## 11. Schema expansion sequence (when the database is provisioned)

1. `prisma migrate dev` the landed core schema (§10.1–10.2 subset already in `schema.prisma`).
2. Module models for §10.3–§10.5 (incl. `processed_webhook_events` and child tables for breach steps/disclosure schedules/payment allocations) are **landed in `schema.prisma`** with migration `20261206010000_module_models` generated from the preserved v1 baseline — applying both migrations waits for provisioning.
3. Backfill seeds from the sandbox fixtures (SAMPLE-labeled) — never production data into dev.
4. Swap `StoreService` reads/writes module-by-module behind the existing service boundaries (services already isolate store access), keeping the sandbox adapter for tests/dev parity; run the backup-restore drill (M16) against the migrated database before launch.
