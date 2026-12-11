# Philippine Lending Marketplace — User Account, RBAC and Multi-Level Approval Proposal

**Version:** 0.1 (approved)
**Date:** 2026-12-08
**Status:** Approved 2026-12-08 by the Business Owner for all five phases. **No implementation has started.** A Work Breakdown Structure is required next under Planning v1.0 §8.
**Prepared for:** Business Owner
**Standards read:** Index v1.7, Planning v1.0, Design & Architecture v1.2, Coding v1.0, Web & UX v1.2, Documentation v1.0, Permissions & Security v1.1, File Naming v1.0.
**Approval record:** Business Owner approved v0.1 on 2026-12-08 (all five phases). Conditions: Q-06 to Q-10 remain as documented defaults or later decisions.

**Changelog v0.1:** First issue. Analysis of the existing NestJS/Prisma sandbox and a five-phase, additive proposal for employee accounts, configurable RBAC, approval limits, and a multi-level loan approval workflow. Approval recorded 2026-12-08; no design change.

---

## 1. Executive Summary

### 1.1 What was asked

A centralized User and Access Management module for the lending portal:

- employee accounts with unique usernames and securely hashed passwords;
- configurable roles and granular permissions, enforced by the API;
- a configurable multi-level loan approval workflow with approval limits and separation of duties;
- complete, protected approval history and audit records;
- role-specific dashboards and strong session/security controls.

### 1.2 What already exists (verified in code, 2026-12-08)

The repository already has a working sandbox foundation that this proposal extends rather than replaces:

- **API:** NestJS 11 modular monolith at `apps/api`, global prefix `/api/v1`, Helmet, CORS, global validation pipe.
- **Storage:** `StoreService` in-memory arrays, seeded with two entities, four users, four roles, 32 permission codes, and sample approval limits. `apps/api/prisma/schema.prisma` and two migrations exist, but the API does **not** connect to PostgreSQL yet; `DATABASE_URL` is unset and health reports `not_configured`.
- **Authentication:** email/password with scrypt hashing, mobile OTP, TOTP MFA, 15-minute access tokens, 14-day rotating refresh tokens, five-attempt/15-minute transient lockout, suspended-account rejection.
- **Authorization:** `AuthGuard` plus `PermissionsGuard` with `@RequirePermissions`, roles resolved to permission codes per request, entity-scoped service checks.
- **Loan workflow:** `draft → submitted → offer_ready → approved | rejected`, plus `appeal_review`; single approval decision with maker≠checker, acknowledged-disclosure check, role-based limit check, and optional co-approval.
- **Audit:** `AuditService` writes an in-memory `AuditLogRecord`; approval decisions are stored in `ApprovalDecisionRecord`.
- **Admin UI:** React `apps/admin-web` with eleven sections, including a Users page limited to suspend/reactivate. Navigation is not permission-gated.
- **Demo UI:** static `prototypes/admin-portal` with the same flows on sample data and a collapsible sidebar. It is not connected to the API.
- **Tests:** Jest unit tests plus one HTTP integration journey covering the legacy borrower flow.

### 1.3 The main gaps

| Area | Current state | Gap to the request |
|---|---|---|
| Employee identity | Email/mobile login; display name only | No username, employee number, department, branch profile, creator, last login, login history |
| Account lifecycle | `active` / `suspended`; transient lockout | No pending/deactivated states, manual lock/unlock, password reset, forced password change |
| Role management | Four seeded roles; no API to manage them | Roles and permissions are not configurable by administrators |
| Permission model | 32 string codes, partly module-shaped | No module/action catalogue, no role editor, no permission matrix, no privilege-escalation rules |
| Approval workflow | One approval decision | No Credit Investigator, Credit Analyst, Branch Manager, Final Approver, or Disbursement stages |
| Approval rules | One limit per role per entity | No rules by amount band, loan type, product, branch, or user; no versioned policy |
| Controls | Maker≠checker, co-approval | No stage-order enforcement, return-for-correction, distinct approvers, or approved-record lock |
| History | Approval record + status history | No IP/user-agent, no stage snapshots, mutable in-memory records |
| Dashboards | One generic dashboard | No role-specific pending-approval queues |
| Frontend gating | All sections visible | Menu and route protection is not permission-aware |

### 1.4 Proposed approach

A **five-phase, additive** delivery. The existing login, borrower journey, and approval endpoints keep working throughout. The new capability is introduced behind an explicit per-entity workflow mode (`legacy` by default, `multi_level` after sign-off), with one authorization path and one workflow engine that can run a one-stage legacy policy or a multi-stage policy.

No existing table, endpoint, or role is dropped in the first release. Existing users are backfilled, not recreated. Existing loan records keep their statuses and gain a workflow link.

### 1.5 Out of scope for this proposal

- Provisioning the production PostgreSQL instance, backups, and hosting. The proposal supplies migration artifacts; it does not deploy them.
- Final approval-limit values. These remain **SAMPLE** until Decision D-09 is signed by the owner and counsel.
- Borrower onboarding, KYC vendor integration, payment-provider changes, and mobile-app staff screens.
- SSO/SAML, Active Directory, hardware security keys, and e-signatures.
- A full document-management or records-retention platform.
- Replacing the existing borrower self-service flow. Staff-originated applications are added alongside it.
- Updating the static demo portal. It can mirror the new screens in a later phase if requested.

### 1.6 Decisions requested before Phase 1

The detailed questions are in §15. The gating decisions are: scope/phase approval, username policy, database timing, workflow cutover mode, and whether a separate Senior Manager role is required.

---

## 2. Current Implementation Analysis

### 2.1 Request path and storage

`main.ts` sets `/api/v1`, Helmet, CORS, and a whitelisting `ValidationPipe`. `AppModule` wires Store, Audit, Auth, Entities, Identity, Pricing, Applications, Loans, Payments, Items, Complaints, Notifications, Users, Health, and Reports modules. All state lives in `StoreService` arrays for the lifetime of the process.

The Prisma schema mirrors the domain but is not the runtime source of truth. Any proposal that assumes database-level enforcement today would be inaccurate. The design therefore separates **domain enforcement** (available now) from **database enforcement** (lands with provisioning).

### 2.2 Authentication

`AuthService` supports:

- password login by email (`login`), scrypt verification;
- OTP login by mobile with a 5-attempt challenge;
- TOTP enrollment and verification;
- access token (JWT HS256, default 900 s) and rotating opaque refresh token (default 14 days, SHA-256 hashed);
- failed-attempt counter and a 15-minute `loginLockedUntil`;
- suspended-account rejection on login, refresh, and access-token authentication.

Missing for the request: username, employee fields, password reset, login history, last-login timestamp, password-change enforcement, session idle/absolute expiry beyond the refresh TTL, manual unlock, deactivation, IP/user-agent capture, and password policy.

`buildContext()` recomputes roles and permissions on every request from `userEntityRoles` and `rolePermissions`. That is the right behavior for immediate revocation and should be preserved.

### 2.3 Roles and permissions

The seed contains:

- roles `super_admin`, `borrower`, `loan_officer`, `dpo`;
- 32 permission codes such as `applications:approve`, `users:write`, `loans:disburse`;
- `role_permissions` and `user_entity_roles` (with optional `branchId`);
- `approval_limits` keyed by `entityId + roleCode`.

`PermissionsGuard` is a correct deny-by-default guard, but it only checks a flat code list. There is no role CRUD, no permission catalogue metadata, no UI matrix, and no rule preventing an administrator from granting permissions they do not hold. `UsersService` supports list/get/status only. `ApplicationsService.list()` uses `applications:approve` as the staff/borrower switch; that needs a clearer `view_all` scope.

### 2.4 Loan application and approval

`LoanApplicationStatus` is `draft | submitted | offer_ready | approved | rejected | appeal_review`. `ApplicantsService`:

- creates a draft for the authenticated borrower;
- requires an affordability assessment before submit;
- auto-rejects an affordability failure;
- accepts staff `offer`, `approve`, and `reject`;
- enforces creator≠approver, acknowledged disclosure, a role/entity limit, and co-approval above a threshold;
- records `ApprovalDecisionRecord` with `stepOrder` and a limit-check JSON snapshot;
- records status history and central audit entries.

There is no workflow instance, no stage definition, no policy selection by amount/product/branch, no return path, no pending-approval query, no stage-level actor snapshot, and no protection against the same user acting at two approval stages.

### 2.5 Audit

`AuditService.record()` prepends a record with actor, action, record type/id, metadata, and timestamp. `AuditLogRecord` has no IP, user agent, request ID, or tamper-evidence fields. Nothing prevents mutation of the array. The `audit:read` permission exists.

### 2.6 Frontend

`apps/admin-web/src/App.tsx` is a single component with a `Section` union and conditional rendering. It logs in with email/password, supports MFA, and loads each section on demand. The Users section only lists users and toggles status. There are no role, permission, policy, approval-inbox, login-history, or audit screens. The nav renders every section regardless of permissions.

### 2.7 Tests

`app.integration.spec.ts` covers unauthenticated access, admin entity scope, borrower denial, OTP sign-in, and the full borrower journey through legacy approval, booking, disbursement, payment, and notifications. Unit tests cover application rules. There are no negative tests for RBAC configuration, privilege escalation, workflow order, limit bypass, return/reject validation, deactivated login, password reset, or audit immutability.

---

## 3. Design Principles

1. **Additive before replacement.** Ship new tables, endpoints, and UI beside the old path; cut over by configuration after regression sign-off.
2. **One enforcement path.** The API is authoritative. Hiding a button is never the control. Guard, service, and workflow checks all run server-side.
3. **Configuration over code.** Roles, permissions, approval stages, amount bands, and limits are data. Code names capabilities, not people.
4. **Separation of duties.** The creator cannot approve; approval stages use distinct users by default; disbursement keeps maker≠checker.
5. **Least privilege and entity scope.** Every query is scoped by entity and, where configured, branch. Deny by default.
6. **Append-only history.** Approval actions and audit records are inserted, never updated or deleted.
7. **Backward compatibility.** Existing usernames/emails, roles, tokens, application statuses, and endpoints continue to work.
8. **No silent dead ends.** If no eligible approver exists, the API blocks with an actionable configuration error and the admin dashboard surfaces it.
9. **Right-sized security.** Use proven local primitives (scrypt, JWT, opaque refresh tokens) before adding vendors; state what is deferred and why.
10. **No secrets in documents, seeds, or logs.** Environment variables are named only.

---

## 4. Proposed Domain Design

### 4.1 Employee accounts

Extend `User` rather than create a parallel identity:

| Field | Purpose |
|---|---|
| `username` | Unique, case-insensitive, required for staff; optional for borrower accounts |
| `employeeNo` | Employee number, unique per entity assignment |
| `status` | `pending`, `active`, `locked`, `suspended`, `deactivated` |
| `createdByUserId` | Who created the account |
| `lastLoginAt` | Last successful sign-in |
| `passwordChangedAt` | Password age |
| `mustChangePassword` | Forces a change after reset or invite |
| `failedLoginAttempts`, `loginLockedUntil`, `lockReason` | Lockout and manual lock |
| `deactivatedAt` | Soft-deactivation timestamp |
| `updatedAt` | Standard concurrency/audit field |

Per-entity employment data belongs on the assignment (`user_entity_roles`), not on the global user: `employeeNo`, `department`, `jobTitle`, `branchId`, `validFrom`, `validTo`, `status`. This supports one employee serving more than one entity without duplicating the login.

**Login identifier:** staff sign in with `username` or `email`; borrowers keep email and mobile OTP. The login DTO accepts `usernameOrEmail` while still accepting the existing `email` field for compatibility.

**Account lifecycle:**

- **Invite/create:** administrator supplies identity, assignment, role, and a temporary password or one-time setup token. No plaintext password is ever returned in production.
- **Activate:** first successful sign-in or token consumption.
- **Suspend:** immediate block; all sessions revoked; reason recorded.
- **Deactivate:** soft delete; login blocked; records retained; reactivation is an audited action.
- **Lock/unlock:** automatic after failed attempts; manual lock by an administrator with a reason.
- **Password reset:** administrator issues a single-use token (hash stored, 30-minute TTL) or triggers a self-service email flow when a provider exists. Reset revokes all sessions and sets `mustChangePassword`.
- **Password change:** self-service requires the current password; policy checks apply.

### 4.2 Roles and permissions

Keep the existing string permission codes for compatibility and add catalogue metadata. A permission is `module:action`:

**Modules:** `dashboard`, `borrowers`, `applications`, `evaluation`, `investigation`, `approval`, `disbursement`, `payments`, `collections`, `reports`, `users`, `roles`, `settings`, `audit`, `policies`, `limits`, `pricing`, `kyc`, `privacy`, `complaints`.

**Actions:** `view`, `create`, `edit`, `delete`, `submit`, `review`, `recommend`, `approve`, `reject`, `release`, `export`, `manage`.

Examples: `applications:view`, `applications:create`, `applications:submit`, `investigation:review`, `evaluation:recommend`, `approval:approve`, `approval:reject`, `disbursement:release`, `users:manage`, `roles:manage`, `policies:manage`, `audit:export`.

Existing codes remain valid and are mapped to the new metadata during backfill. New codes are added only where the old ones are too coarse.

**Role model:**

- `Role`: `code`, `name`, `description`, `isSystem`, `rank`, `isAssignable`, timestamps.
- System roles: Super Administrator, Administrator, Branch Manager, Loan Officer, Credit Investigator, Credit Analyst, Final Approver, Disbursement Officer, Collection Officer, Auditor, DPO, Borrower.
- Custom roles are created by cloning a system role, then editing the matrix.
- `rank` supports privilege-escalation checks (an administrator cannot grant a role or permission above their own rank).

**Privilege-escalation controls:**

- Only a Super Administrator may create/edit system roles or grant `roles:manage`, `users:manage`, or `settings:manage`.
- An administrator cannot grant a permission they do not hold themselves.
- No one may change their own role, status, or approval authority.
- A role in use cannot be deleted; it is archived instead.
- The last active Super Administrator cannot be suspended, deactivated, or demoted.
- Role and permission changes are audited and immediately effective (context is rebuilt per request).

### 4.3 Approval policy

A **policy** is a versioned, configurable rule set for one entity, optionally narrowed by product, loan kind, and branch:

| Field | Meaning |
|---|---|
| `entityId` | Scope |
| `code`, `name`, `version` | Identity and versioning |
| `productId?`, `loanKind?`, `branchId?` | Optional narrowing |
| `minAmountPeso`, `maxAmountPeso` | Amount band |
| `priority` | Tie-break when several policies match |
| `status` | `draft`, `active`, `superseded`, `archived` |
| `effectiveFrom`, `effectiveTo?` | Validity window |
| `requireDistinctApprovers` | Default true for approval stages |
| `createdByUserId`, timestamps | Audit |

A **stage** belongs to a policy:

| Field | Meaning |
|---|---|
| `stageOrder` | Enforced sequence, 1..n |
| `name` | e.g. Credit Investigation, Credit Analysis, Branch Approval, Final Approval, Release |
| `kind` | `review`, `recommend`, `approve`, `release` |
| `requiredRoleCode` | Role that may act |
| `requiredPermission` | e.g. `approval:approve` |
| `limitSource` | `user_limit`, `role_limit`, `none` |
| `minAmountPeso?`, `maxAmountPeso?` | Stage-specific authority band |
| `isFinal` | Marks the last approval before release |
| `allowReturn` | Whether the stage may return for correction |
| `slaHours?` | Dashboard ageing |

**Policy selection:** at submit or resubmit, select active policies matching the entity, product/kind/branch (null means any), amount band, and effective date; sort by specificity then priority; require exactly one. Zero matches or ambiguous matches raise a configuration error visible to administrators, not a silent rejection.

**Sample policy (SAMPLE — pending D-09):**

| Amount band | Stages |
|---|---|
| ≤ ₱50,000 | Branch Manager (approve) → Disbursement Officer (release) |
| ₱50,000.01–₱200,000 | Branch Manager → Final Approver → Disbursement Officer |
| > ₱200,000 | Branch Manager → Senior Manager → Final Approver → Disbursement Officer |

The values are examples from the request, stored as seed data, not hardcoded.

### 4.4 Workflow instance and actions

- `ApprovalInstance`: application, policy + version snapshot, amount snapshot, status (`pending`, `approved`, `rejected`, `returned`, `cancelled`), current stage, started/completed timestamps, revision link.
- `ApprovalStageInstance`: instance, order, name, required role/permission, status (`waiting`, `active`, `approved`, `rejected`, `returned`, `skipped`), assigned user (optional), decided-by, decision time, comments, limit snapshot.
- `ApprovalAction`: append-only record of every submit/review/recommend/approve/reject/return/release action with actor, role, employee name, username, from/to status, comments, IP, user agent, and timestamp.

**Controls enforced by the service, not the UI:**

- Only the active stage may be acted on; order cannot be skipped.
- The actor must hold the stage's role/permission in the application's entity and branch.
- The creator of the application cannot act at any stage, including release.
- With `requireDistinctApprovers`, the same user cannot act at two approval stages of one instance.
- Co-approval, where configured, requires a different eligible user.
- Approval authority is checked against the instance amount and the actor's effective limit. Over-limit actions are rejected.
- Rejection requires a reason. Return requires comments describing the required corrections.
- A final approval cannot complete if a required stage is not approved.
- Release cannot occur before final approval.
- Concurrent decisions use a transaction plus a stage `version`/row lock; the loser receives `409`.
- No client-supplied status, role, limit, or stage order is trusted.

**Application status mapping:** retain the current enum and add `returned`. The instance carries detailed state. `submitted` means an instance is in flight; `approved`/`rejected` only follow a completed instance. `offer_ready` remains for legacy clients. In legacy mode, the engine runs a one-stage policy so the existing endpoint behavior and tests are preserved.

**Return and resubmit:** returning sets the application to `returned` and records the required corrections. Editing is limited to the maker; resubmission creates a new instance revision and preserves the old instance and actions.

**Approved-record immutability:** after final approval, financial fields are locked. A separate amendment/reversal request (Phase 5) requires its own approval and leaves the original record intact.

### 4.5 Approval limits

Introduce `UserApprovalLimit`:

| Field | Meaning |
|---|---|
| `entityId`, `userId?`, `roleCode?` | Authority holder (user row takes precedence) |
| `branchId?`, `productId?` | Optional narrowing |
| `maxAmountPeso` | Ceiling |
| `coApprovalThresholdPeso?` | Co-approval trigger |
| `effectiveFrom`, `effectiveTo?`, `isActive` | Validity |
| `updatedByUserId` | Audit |

Effective limit = the most specific active row (user > role, product/branch specific > entity-wide), never a sum. The legacy `approval_limits` table remains readable during transition; new rows take precedence once migration is verified.

### 4.6 Role-specific dashboards

| Role | Primary dashboard content |
|---|---|
| Loan Officer | My drafts, returned applications, pending submissions |
| Credit Investigator | Assigned investigations, overdue investigations |
| Credit Analyst | Applications for evaluation, completed evaluations |
| Branch Manager | Pending approvals in branch within authority, approved/rejected |
| Final Approver | Awaiting final approval, above-threshold queue |
| Disbursement Officer | Approved loans awaiting release, maker/checker split |
| Collection Officer | Open cases, due activities |
| Administrator | User accounts, locked accounts, failed sign-ins, role changes |
| Auditor | Read-only reports, audit search, exports |
| DPO | Privacy requests, breach steps, audit read |

All counts are entity-scoped and, where configured, branch-scoped. Empty states explain why the queue is empty rather than showing a blank card.

---

## 5. System Architecture

```text
┌──────────────────────────────┐
│ apps/admin-web (React)       │
│ route/menu guards (UX only)  │
└──────────────┬───────────────┘
               │ HTTPS /api/v1
┌──────────────▼───────────────┐
│ NestJS API                   │
│ AuthGuard → PermissionsGuard │
│ RequestContext (IP/UA)       │
│ Controllers (thin)           │
│                              │
│ UsersService  RolesService   │
│ AuthService   PolicyService  │
│ WorkflowService              │
│ AuthorizationService         │
│ AuditService (append-only)   │
└──────────────┬───────────────┘
               │ repository interfaces
       ┌───────┴────────┐
       │                │
┌──────▼──────┐  ┌──────▼──────────┐
│ StoreService│  │ PrismaService   │
│ (sandbox)   │  │ (PostgreSQL)    │
└─────────────┘  └─────────────────┘
```

### 5.1 New services

- **`RequestContext`** — an interceptor plus `AsyncLocalStorage` capturing IP, user agent, and request ID, so services can write audit records without threading request objects through every call.
- **`AuthorizationService`** — effective permissions, role rank, entity/branch scope, and privilege-escalation checks. Guards stay thin.
- **`UsersService` (expanded)** — create, update, lifecycle, reset, lock/unlock, assignments, sessions, login history.
- **`RolesService`** — role CRUD, permission matrix, impact preview, system-role protection.
- **`ApprovalPoliciesService`** — policy/stage/limit CRUD, validation, simulation, activation, versioning.
- **`WorkflowService`** — policy resolution, instance creation, stage transitions, authority checks, concurrency, timeline.
- **`AuditService` (expanded)** — IP/user-agent/request-ID, actor snapshots, filter/export, append-only guarantees.

### 5.2 Persistence strategy

The API currently reads `StoreService` directly. A full repository rewrite would violate the incremental requirement. The proposal therefore:

1. adds repository interfaces and Prisma implementations for the **new** modules first;
2. keeps `StoreService` as the sandbox adapter behind the same interfaces;
3. migrates existing modules when `DATABASE_URL` is provisioned and the migration is verified;
4. never runs two write paths for the same record in production.

### 5.3 Transaction and concurrency rules

- Approval actions run in one database transaction: lock the instance/stage, re-check authority and limit, insert the action, update stage and instance, update application status, write audit.
- A unique constraint on `(instance_id, stage_order, actor_user_id, action)` plus the stage version check prevents duplicate decisions.
- Policy activation is transactional and supersedes the previous version only after validation.
- Role/permission edits are transactional; affected sessions need no flush because context is rebuilt per request.

### 5.4 Real-time behavior

Dashboards poll every 30–60 seconds. No WebSocket or message bus is justified at staff scale. Notifications continue through the existing `NotificationsService`.

---

## 6. Tech Stack

| Layer | Choice | Rationale |
|---|---|---|
| API | NestJS 11 + TypeScript | Existing architecture; guards, DI, validation already in place |
| Database | PostgreSQL + Prisma 6 | Existing schema target; relational constraints fit roles, stages, and audit |
| Validation | `class-validator` DTOs + service checks | Existing convention; whitelisting already enabled |
| Money | `decimal.js`, Decimal(19,4) | Existing money handling; no floats for authority comparisons |
| Auth | JWT access token + hashed opaque refresh token + scrypt | Existing primitives; no new dependency |
| Password hashing | Node `scrypt` with explicit parameters and rehash-on-login | Already used; Argon2id is optional only if approved as a dependency change |
| Frontend | React + existing CSS tokens | Existing admin-web; no new UI framework required |
| Tests | Jest + Supertest | Existing setup |
| Polling | 30–60 s | Staff-scale load; WebSockets deferred |

**Load assumption:** tens to low hundreds of staff users and a few thousand applications per month. If volume grows, add indexes and a permission cache with version invalidation; do not add a separate authorization service yet.

**Deferred and why:** SSO/SAML, hardware keys, WAF, distributed rate limiting, and full tamper-evident audit chains are deferred until real user volume or a compliance requirement justifies them. The triggers are stated in §10.

---

## 7. Database Schema

### 7.1 Changed models

**`User`** — add `username` (unique, case-insensitive), `employeeNo?`, `status` expanded, `createdByUserId?`, `lastLoginAt?`, `passwordChangedAt?`, `mustChangePassword`, `failedLoginAttempts`, `loginLockedUntil?`, `lockReason?`, `deactivatedAt?`, `updatedAt`.

**`Role`** — add `description?`, `isSystem`, `rank`, `isAssignable`, timestamps.

**`Permission`** — add `module`, `action`, `isSystem`; keep `code` unique.

**`UserEntityRole`** — add `employeeNo?`, `department?`, `jobTitle?`, `status`, `validFrom?`, `validTo?`; keep `branchId`.

**`ApprovalLimit`** — retain for compatibility; add `userId?`, `branchId?`, `productId?`, `effectiveFrom?`, `effectiveTo?`, `isActive`, `updatedByUserId?`; or supersede with `UserApprovalLimit` and migrate rows during Phase 3.

**`AuditLog`** — add `ipAddress?`, `userAgent?`, `requestId?`, `actorUsername?`, `actorEmployeeName?`, `prevHash?`, `recordHash?`.

**`UserSession`** — add `ipAddress?`, `userAgent?`, `lastUsedAt`, `absoluteExpiresAt`, `revokedReason?`.

### 7.2 New models

```text
LoginHistory
  id, userId?, usernameAttempted, success, failureReason?,
  ipAddress?, userAgent?, createdAt

PasswordResetToken
  id, userId, tokenHash, expiresAt, usedAt?, createdByUserId?,
  createdAt

ApprovalPolicy
  id, entityId, code, name, version, productId?, loanKind?, branchId?,
  minAmountPeso, maxAmountPeso, priority, status,
  requireDistinctApprovers, effectiveFrom, effectiveTo?,
  createdByUserId, createdAt, activatedAt?

ApprovalPolicyStage
  id, policyId, stageOrder, name, kind, requiredRoleCode,
  requiredPermission, limitSource, minAmountPeso?, maxAmountPeso?,
  isFinal, allowReturn, slaHours?

ApprovalInstance
  id, applicationId, entityId, policyId, policyVersion,
  amountPeso, status, currentStageOrder, revisionOfId?,
  startedAt, completedAt?, createdAt

ApprovalStageInstance
  id, instanceId, stageOrder, name, requiredRoleCode,
  requiredPermission, status, assignedUserId?,
  decidedByUserId?, decidedAt?, comments?, limitSnapshot?,
  version

ApprovalAction
  id, instanceId, stageOrder, action, actorUserId,
  actorUsername, actorEmployeeName, actorRoleCode,
  fromStatus?, toStatus, comments?, ipAddress?, userAgent?,
  createdAt

UserApprovalLimit
  id, entityId, userId?, roleCode?, branchId?, productId?,
  maxAmountPeso, coApprovalThresholdPeso?, effectiveFrom,
  effectiveTo?, isActive, updatedByUserId?, createdAt, updatedAt

ApplicationAmendment
  id, applicationId, requestedByUserId, reason, changes,
  status, approvalInstanceId?, createdAt, decidedAt?
```

### 7.3 Constraints and indexes

- `User.username` unique, case-insensitive; `User.email` and `User.mobile` remain unique where present.
- `LoginHistory (userId, createdAt)`, `(usernameAttempted, createdAt)`.
- `PasswordResetToken (tokenHash)` unique; expiry and used-at indexes.
- `ApprovalPolicy (entityId, status, priority)`; unique `(entityId, code, version)`.
- `ApprovalPolicyStage (policyId, stageOrder)` unique.
- `ApprovalInstance (applicationId, status)`; `(entityId, status)`.
- `ApprovalStageInstance (instanceId, stageOrder)` unique; `(requiredRoleCode, status)`.
- `ApprovalAction (instanceId, stageOrder, createdAt)`; unique `(instanceId, stageOrder, actorUserId, action)`.
- `UserApprovalLimit (entityId, userId, roleCode, productId, branchId, effectiveFrom)` with a documented NULL-handling rule.

### 7.4 Access matrix

Legend: **V** view, **C** create, **E** edit, **D** delete/archive, **S** submit, **R** review, **Rec** recommend, **A** approve, **Rej** reject, **Rel** release, **Ex** export, **M** manage. Every role is entity-scoped; Branch Manager, Loan Officer, Investigator, Analyst, and Collection Officer are also branch-scoped where assignments define a branch. Auditor access is limited to read-only reports and audit records, as requested.

**Requested modules**

| Role | Dashboard | Borrowers | Applications | Investigation | Evaluation | Approval | Disbursement | Payments | Collections | Reports | Users | Roles | Audit | Policies/Limits |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Super Administrator | V | V C E D | V C E D S | V R | V Rec | V A Rej | V Rel | V E | V C E | V Ex | V C E D M | V C E D M | V Ex | V C E D M |
| Administrator | V | V | V | V | V | V | V | V | V | V Ex | V C E D M | V C E M | V Ex | V E M |
| Branch Manager | V | V | V A Rej | V R | V Rec | V A Rej | V | V | V | V Ex | – | – | – | – |
| Loan Officer | V | V C E | V C E S | V | – | – | – | – | V | – | – | – | – | – |
| Credit Investigator | V | V | V R | V R | – | – | – | – | – | – | – | – | – | – |
| Credit Analyst | V | V | V | V | V Rec | – | – | – | – | – | – | – | – | – |
| Final Approver | V | V | V A Rej | V | V | V A Rej | – | – | – | – | – | – | – | – |
| Disbursement Officer | V | – | V | – | – | V | V Rel | V | – | – | – | – | – | – |
| Collection Officer | V | V | – | – | – | – | – | V | V C E | – | – | – | – | – |
| Auditor | V | – | – | – | – | – | – | – | – | V Ex | – | – | V Ex | – |
| DPO | V | – | – | – | – | – | – | – | – | V Ex | – | – | V Ex | – |
| Borrower (existing) | V own | – | V C E S own | – | – | – | – | V own | – | – | – | – | – | – |

**Existing modules (retained and mapped in Phase 2)**

| Role | KYC | Privacy | Complaints | Pricing | Entities/Licenses | Items | Notifications | Settings |
|---|---|---|---|---|---|---|---|---|
| Super Administrator | V C E D | V C E D | V C E D | V C E D | V C E D | V C E D | V | V C E D M |
| Administrator | V | V | V | V | V | V | V | V E M |
| Branch Manager | V | – | V | V | – | V | V | – |
| Loan Officer | V R | – | V | V | V | V | V | – |
| Credit Investigator | V | – | – | – | – | – | V | – |
| Credit Analyst | – | – | – | V | – | – | V | – |
| Final Approver | – | – | – | V | – | – | V | – |
| Disbursement Officer | – | – | – | V | – | – | V | – |
| Collection Officer | – | – | V | – | – | – | V | – |
| Auditor | – | – | – | – | – | – | V | – |
| DPO | – | V C E | V E | – | V | – | V | – |
| Borrower (existing) | V C own | V own | V C own | V | V | V | V own | – |

`–` means no access. Approval authority is additionally constrained by the actor's limit and the policy stage, not by this matrix alone. The permission catalogue remains the detailed source; this matrix is the signable summary.

### 7.5 Migration strategy

1. **Expand:** add nullable columns, new enums, new tables, and indexes. No drops.
2. **Backfill:** generate usernames from existing emails (collision-safe suffix), map existing roles/permissions to catalogue metadata, create employment rows from existing assignments, seed system roles and the sample legacy policy.
3. **Dual-read:** login accepts username or email; limits read new rows first, legacy rows second; workflow mode defaults to `legacy`.
4. **Verify:** run the regression suite and a data reconciliation script (user count, role count, assignment count, application count).
5. **Cut over:** enable `multi_level` per entity after sign-off; keep the legacy endpoint as a compatibility adapter.
6. **Contract later:** remove compatibility code in a separately approved change, not in the first release.

**Important:** no `prisma migrate deploy` will be run in this environment until `DATABASE_URL` and a target database are provided. Migration SQL and the schema can be prepared and validated without applying them.

---

## 8. API Design

All endpoints are under `/api/v1`, require `AuthGuard`, and use the named permission. Controllers stay thin; services own the rules.

### 8.1 Authentication

| Method | Path | Permission | Notes |
|---|---|---|---|
| POST | `/auth/login` | public | Accepts `usernameOrEmail` or legacy `email`; returns MFA challenge or tokens |
| POST | `/auth/refresh` | public | Rotates refresh token; rejects suspended/deactivated users |
| POST | `/auth/logout` | authenticated | Revokes session(s) |
| GET | `/auth/me` | authenticated | Returns safe profile, roles, permissions, assignments |
| POST | `/auth/password/change` | authenticated | Requires current password; revokes other sessions |
| POST | `/auth/password/forgot` | public | Generic response; no account enumeration |
| POST | `/auth/password/reset` | public | Single-use hashed token; sets `mustChangePassword` |
| POST | `/auth/mfa/enroll`, `/auth/mfa/enable`, `/auth/mfa/verify` | authenticated/public | Existing behavior preserved |

### 8.2 User administration

| Method | Path | Permission |
|---|---|---|
| GET | `/admin/users` | `users:view` |
| POST | `/admin/users` | `users:create` |
| GET | `/admin/users/:id` | `users:view` |
| PATCH | `/admin/users/:id` | `users:edit` |
| POST | `/admin/users/:id/status` | `users:manage` |
| POST | `/admin/users/:id/lock` | `users:manage` |
| POST | `/admin/users/:id/unlock` | `users:manage` |
| POST | `/admin/users/:id/password-reset` | `users:manage` |
| POST | `/admin/users/:id/roles` | `users:manage` |
| POST | `/admin/users/:id/sessions/revoke` | `users:manage` |
| GET | `/admin/users/:id/login-history` | `users:view` |
| GET | `/admin/users/:id/activity` | `users:view` or `audit:view` |

Rules: no self-status/role change; no grant above the actor's rank; entity scope required; responses never include password hashes, TOTP secrets, or reset tokens in production.

### 8.3 Roles and permissions

| Method | Path | Permission |
|---|---|---|
| GET | `/admin/permissions` | `roles:view` |
| GET | `/admin/roles` | `roles:view` |
| POST | `/admin/roles` | `roles:create` |
| GET | `/admin/roles/:id` | `roles:view` |
| PATCH | `/admin/roles/:id` | `roles:edit` |
| PUT | `/admin/roles/:id/permissions` | `roles:manage` |
| POST | `/admin/roles/:id/clone` | `roles:create` |
| DELETE | `/admin/roles/:id` | `roles:delete` (archive only; system roles blocked) |
| GET | `/admin/roles/:id/impact` | `roles:view` (user count and affected modules) |

### 8.4 Approval policies and limits

| Method | Path | Permission |
|---|---|---|
| GET/POST | `/admin/approval-policies` | `policies:view` / `policies:create` |
| GET/PATCH | `/admin/approval-policies/:id` | `policies:view` / `policies:edit` |
| POST | `/admin/approval-policies/:id/stages` | `policies:edit` |
| PATCH/DELETE | `/admin/approval-policies/:id/stages/:stageId` | `policies:edit` |
| POST | `/admin/approval-policies/:id/validate` | `policies:view` |
| POST | `/admin/approval-policies/:id/simulate` | `policies:view` |
| POST | `/admin/approval-policies/:id/activate` | `policies:manage` |
| POST | `/admin/approval-policies/:id/clone` | `policies:create` |
| GET/POST | `/admin/approval-limits` | `limits:view` / `limits:create` |
| PATCH | `/admin/approval-limits/:id` | `limits:edit` |

Activation validates: exactly one matching policy per amount band, at least one eligible role per stage, no stage limited below the policy band, final stage present, release stage after final approval.

### 8.5 Workflow

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/approvals/pending` | `approval:view` | Stages active for the caller's roles/scope and within authority |
| GET | `/approvals/:id` | `approval:view` | Instance, stages, timeline, limits, comments |
| POST | `/approvals/:id/stages/:order/review` | `investigation:review` | Investigation result |
| POST | `/approvals/:id/stages/:order/recommend` | `evaluation:recommend` | Recommendation, not approval |
| POST | `/approvals/:id/stages/:order/approve` | `approval:approve` | Authority and order checks |
| POST | `/approvals/:id/stages/:order/reject` | `approval:reject` | Reason required |
| POST | `/approvals/:id/stages/:order/return` | `approval:edit` | Comments required; returns to maker |
| POST | `/approvals/:id/stages/:order/release` | `disbursement:release` | Only after final approval |
| GET | `/applications/:id/approval-history` | `applications:view` | Full timeline |
| POST | `/applications/:id/submit` | `applications:submit` | Existing endpoint; starts an instance |
| POST | `/applications/:id/approve` and `/applications/:id/reject` | `approval:approve` / `approval:reject` | **Compatibility adapter**; maps to the active stage and applies every new check |
| POST | `/applications/:id/amendments` | `applications:edit` | Phase 5; creates an amendment request |

**Error behavior:** `400` invalid DTO or missing reason, `401` missing/expired token, `403` unauthorized/self-approval/over-limit/out-of-scope, `404` wrong entity or unknown record, `409` stale stage/duplicate decision/already approved, `422` policy/limit configuration prevents an action.

### 8.6 Dashboards and audit

| Method | Path | Permission |
|---|---|---|
| GET | `/dashboard/summary` | `dashboard:view` (role-aware payload) |
| GET | `/audit-logs` | `audit:view` (filters: actor, action, record, date, entity) |
| GET | `/audit-logs/export` | `audit:export` (CSV, server-side scope) |

---

## 9. Frontend Architecture

### 9.1 Screens per role

| Screen | Primary roles | Key content |
|---|---|---|
| Sign-in | All | Username/email, password, MFA, locked/suspended/password-expired states |
| Dashboard | All | Role-specific cards and queues; entity/branch context |
| My Approvals | Investigator, Analyst, Branch Manager, Final Approver, Disbursement | Pending, returned, completed; amount, stage, age, authority |
| Approval detail | Same | Borrower summary, frozen disclosure, stage timeline, comments, actions |
| Applications | Loan Officer, Branch Manager, Auditor | Scope-filtered list; create/edit/submit for staff |
| Users | Administrator, Super Administrator | List, create, roles, status, lock/unlock, reset, sessions, login history |
| Roles and permissions | Administrator, Super Administrator | Role list, clone, permission matrix, impact preview |
| Approval policies | Administrator, Super Administrator | Policy list, stage builder, amount bands, validation, simulator, activate |
| Approval limits | Administrator, Super Administrator | User/role/branch/product limits |
| Audit | Auditor, DPO, Administrator | Read-only search, filters, export |
| Access denied | All | Clear message and safe return path |

### 9.2 Key flows

**Sign-in → role dashboard:** enter username/email and password → MFA if required → load `/auth/me` → select the highest-priority landing section allowed by permissions → dashboard.

**Create employee:** Users → Create → identity, assignment (entity/branch/department), role, temporary credential or setup token → review impact → save → audit entry and optional invite.

**Configure a role:** Roles → Clone or New → name/code/rank → permission matrix → impact preview (users, modules) → save → effective immediately; audit entry.

**Configure a policy:** Policies → New version → amount band, product/kind/branch conditions → stages in order with roles, limits, final/release flags → validate → simulate sample amounts → activate.

**Approve a loan:** My Approvals → open → review borrower, disclosure, prior stages and comments → approve/reject/return → confirmation with required comments → timeline and dashboard update.

**Handle a returned application:** Loan Officer sees returned item → edits permitted fields → resubmits → new instance revision; prior actions remain visible.

### 9.3 Layout and design system

- Keep the existing brand palette from `apps/admin-web/src/styles.css` and the collapsible sidebar already demonstrated in `prototypes/admin-portal`.
- Desktop-first for data-heavy screens; every screen must work at 360 px with no horizontal page scroll.
- Tables collapse into stacked cards on small screens; detail views use a drawer or a full-width panel.
- Use the existing card, pill, button, and form conventions. No new UI framework.
- SVG icons only, one stroke style and size. No emoji in user-facing UI.
- Focus-visible states, labelled inputs, `aria-current` for navigation, `aria-live` for async results, and keyboard-operable dialogs.
- Destructive actions require confirmation and a reason where audit requires it.

### 9.4 Frontend authorization

- `AuthContext` exposes `me`, `permissions`, `roles`, and assignments.
- `PermissionGate` hides or disables actions; route guards render an Access Denied page.
- The menu is generated from a permission-mapped route table; hidden sections are also blocked when requested directly.
- The frontend never sends role, permission, status, stage, or limit fields that the server must own.
- A `401` clears the session, shows “session expired”, and returns to sign-in; a `403` shows the denied page with a safe link.
- The API remains the source of truth. Frontend gating is usability, not security.

---

## 10. Security and Privacy

### 10.1 Authentication

- **Password hashing:** keep scrypt with explicit cost parameters; store algorithm parameters with the hash and rehash on successful login when parameters change. Argon2id is a separate approved dependency change, not assumed.
- **Password policy:** minimum length 12, block common/breached patterns where a local list exists, no composition theatre, no password reuse for the last 3 hashes, and no password in logs.
- **Login throttling:** per username+IP and per account; five failures → 15-minute lock; exponential backoff after repeated lockouts; generic failure messages to reduce enumeration.
- **Password reset:** 32-byte random token, SHA-256 hash at rest, 30-minute TTL, single use, all sessions revoked, `mustChangePassword` set.
- **MFA:** existing TOTP; policy can require MFA for privileged roles. Recovery codes are a later, separately approved addition.

### 10.2 Sessions

- Access token 15 minutes; refresh token 14 days; admin idle timeout 30 minutes; absolute session 12 hours (configurable by environment).
- Refresh rotation is already implemented; add reuse detection and revoke the session family on reuse.
- Suspend, deactivate, password reset, and role removal revoke sessions immediately.
- Store IP and user agent on session creation; show active sessions to the user and administrators.

### 10.3 Authorization and separation of duties

- Deny by default; every controller declares a permission; every service re-checks entity/branch scope.
- Maker≠checker for approval, co-approval, disbursement, amendments, and reversals.
- Stage order, required role, authority limit, distinct-approver rule, and final-release rule are enforced server-side.
- Approved financial records are immutable; corrections use an amendment/reversal request with its own approval.
- Direct API tests prove that hiding a button is not the control.

### 10.4 Privilege escalation

- Role rank and “grant only what you hold” checks.
- Only a Super Administrator manages system roles.
- No self-elevation, self-status change, or self-limit change.
- Last active Super Administrator is protected.
- Role changes are audited with before/after permission sets.

### 10.5 Audit and data protection

- Append-only service API; no update/delete methods.
- Database grants deny `UPDATE`/`DELETE` on `audit_logs`, `approval_actions`, and `application_status_history` to the application role.
- Record actor user ID, username, employee name, role, IP, user agent, request ID, previous/new status, comments, and stage/approval level.
- Optional hash chain (`prevHash`/`recordHash`) in Phase 5 for tamper evidence; it is not a substitute for database permissions.
- Mask personal data in logs; never log tokens, passwords, full account numbers, or KYC document contents.
- Financial and personal data are sensitive; access is scoped and audited. Retention periods remain a counsel decision.

### 10.6 Deferred controls and triggers

| Control | Deferred until | Trigger |
|---|---|---|
| SSO/SAML/AD | Organization requires central identity | More than ~50 staff or an IT policy |
| Hardware security keys | Privileged-role policy requires it | Admin/counsel decision |
| WAF and distributed rate limiting | Public production traffic | Launch or first abuse signal |
| Tamper-evident audit chain | Audit/compliance review | Regulator or auditor request |
| Permission cache | Measured authorization latency | p95 guard time exceeds the agreed budget |

---

## 11. Deployment and Handover

### 11.1 Delivery sequence

1. Expand schema and backfill reference data in a staging database.
2. Deploy API with `legacy` workflow mode and the new user/role endpoints disabled for non-super-admins.
3. Run regression and new test suites; reconcile counts.
4. Enable user management and RBAC for administrators after sign-off.
5. Create and simulate policies; enable `multi_level` for one entity; observe.
6. Enable remaining entities; publish the runbook.

### 11.2 Rollback

- Phase 1–2: disable the new admin endpoints/UI; existing auth and loan flows are unaffected.
- Phase 3–4: switch the entity back to `legacy`; instances remain readable but no new multi-level actions are accepted.
- Schema: no destructive migration in the first release; rollback drops only new tables after a verified backup.
- Never roll back by deleting audit or approval records.

### 11.3 Handover

At completion, record the repository owner, hosting owner, database owner, environment-variable names, migration runbook, seed procedure, and credential-transfer steps. No credentials belong in this document or the repository.

---

## 12. Development Phases and Acceptance Criteria

Estimates are judgment-based and labeled; dates are not invented. The team assumption in Decision A-05 (owner + AI solo) remains unconfirmed.

### Phase 0 — Approval (this document)

**Deliverable:** signed proposal and answers to §15.
**Sign-off:** Business Owner approves version 0.1 (or a revised version).

### Phase 1 — Employee accounts and authentication hardening

**Estimate:** 16–24 h (est.).
**Deliverables:** schema expansion, username/employee fields, account statuses, login history, last login, password reset/change, manual lock/unlock, session revocation, IP/user-agent audit, expanded user admin API and Users screen.
**Acceptance criteria:**

- A staff account can be created with a unique username and assignment; duplicate usernames are rejected.
- A deactivated or suspended account cannot sign in or refresh; existing tokens fail.
- Five failed attempts lock the account for 15 minutes; an administrator can lock/unlock with a reason.
- A reset token works once, expires in 30 minutes, and revokes all sessions.
- Login history shows success/failure, IP, user agent, and time.
- Existing email logins and the borrower journey still pass.

### Phase 2 — Configurable RBAC

**Estimate:** 16–24 h (est.).
**Deliverables:** permission catalogue with module/action metadata, role CRUD/clone, permission matrix API, rank and privilege-escalation guards, frontend role/permission screens, permission-aware menu and route guards.
**Acceptance criteria:**

- An administrator can create a custom role and assign a subset of permissions.
- A user sees only permitted modules; direct API calls return `403`.
- An administrator cannot grant a permission they do not hold, edit a system role without being a Super Administrator, or change their own role.
- The last active Super Administrator cannot be demoted or suspended.
- Permission changes take effect on the next request and are audited with before/after values.

### Phase 3 — Approval policies and limits

**Estimate:** 16–24 h (est.).
**Deliverables:** policy/stage/limit models and APIs, validation and simulation, sample policy seeds, admin screens, legacy-limit compatibility.
**Acceptance criteria:**

- An administrator can create, validate, simulate, activate, and supersede a policy.
- Policy selection by amount, product/kind, and branch returns exactly one match or a clear configuration error.
- A user-level limit overrides a role limit; an over-limit action is rejected.
- Activation is blocked if a stage has no eligible role or the final/release order is invalid.
- A simulation shows the stages and authority required before activation.

### Phase 4 — Workflow engine and dashboards

**Estimate:** 24–40 h (est.).
**Deliverables:** instance/stage/action models, transition service, pending queue, role dashboards, compatibility adapter, notifications, concurrency handling.
**Acceptance criteria:**

- A submitted application creates an instance and shows the correct stage sequence for its amount.
- Only the active stage's authorized user can act; skipping stages returns `409`.
- The creator cannot approve at any stage; distinct-approver rules are enforced.
- Rejection without a reason and return without comments are rejected with `422`/`400`.
- Approval actions appear in history with actor, username, employee name, role, stage, decision, time, comments, and IP.
- Approved records cannot be edited; release is blocked before final approval.
- Each role dashboard shows only its authorized pending work.
- Concurrent duplicate approvals result in one success and one `409`.
- The legacy endpoint still passes the existing journey test in `legacy` mode.

### Phase 5 — Hardening, migration and cutover

**Estimate:** 12–20 h (est.).
**Deliverables:** amendment/reversal flow, audit immutability grants, export, full test matrix, staging migration dry run, docs/maps, multi-level enablement.
**Acceptance criteria:**

- Audit and approval-action records cannot be updated or deleted through the application.
- An amendment/reversal requires its own approval and leaves the original intact.
- All scenarios in §13 pass in CI and a manual browser check.
- Migration and rollback are rehearsed on staging; counts reconcile.
- `multi_level` can be enabled per entity and rolled back to `legacy` without data loss.
- API docs, System Guide, and maps are updated in the same session as the code.

**Total estimate:** 84–132 h (est.), excluding review time and any database provisioning.

### Per-phase sign-off

| Phase | Signed off by | Evidence |
|---|---|---|
| 1 | Owner + technical reviewer | API tests, browser check, migration diff |
| 2 | Owner + technical reviewer | RBAC test suite, privilege-escalation tests |
| 3 | Owner + technical reviewer | Policy validation/simulation output |
| 4 | Owner + technical reviewer | Workflow test matrix, legacy regression |
| 5 | Owner + technical reviewer | Full suite, staging dry run, docs |

---

## 13. Test and Validation Plan

Every requested scenario maps to an automated test; browser checks cover the UI paths.

| # | Scenario | Test layer | Expected result |
|---|---|---|---|
| 1 | Users cannot access unauthorized modules | Integration + UI | `403`; denied page; no menu entry |
| 2 | Unauthorized actions via direct API | Integration | `403`, no state change |
| 3 | Loan Officer approves own application | Integration | `403`; no approval record |
| 4 | Approval limit exceeded | Unit + integration | `400`/`403`; stage unchanged |
| 5 | Required approval level bypassed | Integration | `409`; stage unchanged |
| 6 | Rejection without reason | Integration | `400`/`422` |
| 7 | Approval history recorded correctly | Integration | All fields present, ordered, append-only |
| 8 | Deactivated account cannot log in | Integration | `403`/`401`; no tokens |
| 9 | Existing functionality remains operational | Regression | Existing journey and module tests pass |
| 10 | Pending approvals visible only to authorized users | Integration + UI | Correct queue per role/scope |
| 11 | Routing by amount/type/branch | Unit + integration | Correct policy and stage sequence |
| 12 | Concurrent duplicate approval | Integration | One success, one `409` |
| 13 | Privilege escalation attempt | Integration | `403`; audit record |
| 14 | Reset token reuse/expiry | Integration | Rejected; sessions revoked |
| 15 | Session revocation on suspend/reset | Integration | Old token fails immediately |
| 16 | Audit modification attempt | Integration/DB grants | Denied |
| 17 | Return for correction and resubmit | Integration | `returned` → new revision; prior history intact |
| 18 | No eligible approver | Integration | Configuration error surfaced; no silent approval |
| 19 | Branch/entity scope | Integration | Cross-branch/entity access denied |
| 20 | Frontend route guard | Browser | Direct URL to a denied section shows Access Denied |

Test data uses SAMPLE accounts only. No real personal data or credentials.

---

## 14. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Two approval paths create a bypass | Unauthorized approval | One engine; legacy endpoint delegates to the active stage; bypass tests |
| Policy misconfiguration leaves no eligible approver | Stuck applications | Validation, simulator, admin health card, explicit `422` with fix guidance |
| Username backfill collisions | Login failures | Collision-safe generation, review report, reversible migration |
| Privilege escalation through role editor | Unauthorized access | Rank rules, “grant only what you hold”, system-role protection, tests |
| In-memory audit gives false immutability | Compliance gap | State the limitation; database grants and append-only API when provisioned |
| Approval-limit values not legally approved | Regulatory exposure | SAMPLE seeds only; D-09 gate before production |
| Migration on live records | Data loss | Expand/backfill/verify, no destructive drops, staging rehearsal, backup |
| Scope creep across five phases | Delayed delivery | Phase gates, per-phase acceptance criteria, no silent scope changes |
| Per-request permission resolution cost | Latency | Measure; add cache with version invalidation only if needed |
| Personal data in IP/login history | Privacy exposure | Scoped access, retention decision, masking, audit |

---

## 15. Open Decisions

| ID | Decision | Recommendation | Why it matters |
|---|---|---|---|
| Q-01 | Approve the five-phase scope and start Phase 1? | Approve; deliver phases in order | The request spans auth, RBAC, policy, workflow, and migration; one release would be unsafe |
| Q-02 | Login identifier | Username or email for staff; keep borrower email/OTP | Matches “unique username” without breaking existing accounts |
| Q-03 | Database timing | Prepare migrations now; keep in-memory sandbox default until `DATABASE_URL` is provided | Avoids blocking code work while keeping the runtime honest |
| Q-04 | Workflow cutover | Per-entity flag, `legacy` default, enable `multi_level` after Phase 4 sign-off | Preserves existing behavior and tests during the build |
| Q-05 | Senior Manager | Add as a separate role (rank between Branch Manager and Final Approver) | The example limit table names it separately from Final Approver |
| Q-06 | Distinct approvers | Require different users at each approval stage by default; creator never acts | Separation of duties; can be relaxed per policy only with approval |
| Q-07 | Static demo portal | Update after the real admin-web screens are stable | Avoids maintaining two UIs during the build |
| Q-08 | Self-service password reset | Admin-issued tokens first; email flow when a provider is configured | No email provider exists today |
| Q-09 | Limit values | Use the request's values as clearly marked SAMPLE seeds; replace after D-09 | Prevents example values becoming policy by accident |
| Q-10 | Auditor access to personal data | Read-only, scoped, masked where possible; export permission separate | Auditor needs evidence without broad data access |

**Resolved 2026-12-08:** Q-01 approved all five phases; Q-02 username or email; Q-03 prepare migrations and keep the in-memory sandbox until `DATABASE_URL` is provided; Q-04 per-entity flag with `legacy` default; Q-05 add a separate Senior Manager role. Q-06 to Q-10 remain as documented defaults unless changed later; a change to them requires an updated design and re-approval if it affects scope.

---

## 16. Approval

| Field | Value |
|---|---|
| Decision-maker | Business Owner |
| Document | User Account, RBAC and Multi-Level Approval Proposal v0.1 |
| Date | 2026-12-08 |
| Decision | Approved — all five phases |
| Conditions | Q-02 username or email; Q-03 prepare migrations and keep sandbox; Q-04 per-entity flag with `legacy` default; Q-05 separate Senior Manager role. Q-06 to Q-10 remain as documented defaults. |

**No code, schema, or migration will be changed until the Work Breakdown Structure for the approved phases is accepted.** The design is approved; implementation still proceeds phase by phase with the sign-off in §12.

---

*End of proposal v0.1.*
