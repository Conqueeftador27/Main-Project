# Philippine Lending Marketplace — User Access Management Work Breakdown Structure

**Last Updated:** 2026-12-08

# PROJECT — USER ACCOUNT, RBAC AND MULTI-LEVEL APPROVAL

**Description:** Add employee accounts, configurable roles and permissions, configurable approval policies and limits, and a multi-level loan approval workflow to the existing NestJS API and React admin portal without replacing the current authentication or loan flows.
**Start:** 2026-12-08 — WBS approved; M1 started.
**End:** Confirm directly — depends on review time, database provisioning, and the Phase 5 cutover sign-off.
**Priority:** High.
**Status:** Development (M1 complete; M2–M4 code complete, all awaiting sign-off).
**Documents:** User-Access-Management-Proposal.md v0.1, approved 2026-12-08 by the Business Owner.
**Team assumption:** Owner + AI builder, sequential (Decision A-05 — confirmed 2026-12-08).
**Standards read:** Index v1.7, Planning v1.0, Design & Architecture v1.2, Coding v1.0, Web & UX v1.2, Documentation v1.0, Permissions & Security v1.1, File Naming v1.0.

---

## M0. Plan approval and prerequisites

**Target:** Before M1 starts | **Status:** Completed
**Description:** Confirm the plan, team assumption, database target, and the absence of conflicting work.
**Deliverables:** Approved WBS; confirmed headcount; confirmed database timing; a clean starting point.

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| T0.1 | Approve this WBS and confirm team assumption A-05 (owner + AI solo, or name roles and headcount). | 2026-12-08 | 2026-12-08 | High | 0.5 (est.) | Owner | Done |
| T0.2 | Confirm database target: keep the in-memory sandbox for now, name the staging PostgreSQL owner, and confirm when `DATABASE_URL` will be available. | 2026-12-08 | 2026-12-08 | High | 0.5 (est.) | Owner | Done |
| T0.3 | Confirm no conflicting uncommitted work in the API or admin-web; record the starting file state. | 2026-12-08 | 2026-12-08 | Medium | 0.5 (est.) | AI Builder | Done |
| T0.4 | Confirm the limit values remain SAMPLE until Decision D-09 is signed; no production limit is implied by this plan. | 2026-12-08 | 2026-12-08 | High | 0.25 (est.) | Owner | Done |

**Done when:** the WBS is approved, A-05 is confirmed or corrected, and the database/SAMPLE-limit conditions are recorded. **Completed 2026-12-08:** WBS approved, A-05 confirmed, sandbox retained with migrations prepared, SAMPLE limits retained.

---

## M1. Employee accounts and authentication hardening

**Target:** Confirm directly after M0 | **Status:** In Review — awaiting sign-off
**Description:** Add the employee identity fields, account lifecycle, login history, password reset/change, lock/unlock, session revocation, and IP/user-agent audit. Existing email logins and the borrower journey keep working.
**Deliverables:** schema expansion and migration artifacts; hardened `AuthService`; expanded `UsersService` and user-admin endpoints; Users screen; tests.
**Acceptance:** Proposal v0.1 §12 Phase 1 criteria — unique username, deactivated/suspended denial, lock/unlock, single-use reset, login history, and regression pass.

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| T1.1 | Expand `User`, `UserSession`, and status enums; add `LoginHistory` and `PasswordResetToken` models. | 2026-12-08 | 2026-12-08 | High | 3 (est.) | AI Builder | Done |
| T1.2 | Write the expand-only migration SQL and a collision-safe username backfill script; validate the schema without applying it. | 2026-12-08 | 2026-12-08 | High | 2 (est.) | AI Builder | Done |
| T1.3 | Update `AuthService`: username-or-email login, status checks, `lastLoginAt`, login-history writes, manual lock/unlock, and generic failure messages. | 2026-12-08 | 2026-12-08 | High | 3 (est.) | AI Builder | Done |
| T1.4 | Add password reset/change, password policy, forced change, and session revocation on reset/suspend/deactivate. | 2026-12-08 | 2026-12-08 | High | 2 (est.) | AI Builder | Done |
| T1.5 | Add `RequestContext` (IP, user agent, request ID) and extend audit records without threading request objects through services. | 2026-12-08 | 2026-12-08 | High | 1.5 (est.) | AI Builder | Done |
| T1.6 | Expand user-admin APIs: create, edit profile, status, lock/unlock, reset, assignments, sessions, login history, activity. | 2026-12-08 | 2026-12-08 | High | 3 (est.) | AI Builder | Done |
| T1.7 | Build the Users screen: list/filter, create/edit form, detail tabs (profile, roles, sessions, login history, activity), and action confirmations. | 2026-12-08 | 2026-12-08 | High | 3 (est.) | AI Builder | Done |
| T1.8 | Tests: username/email login, deactivated/suspended denial, lock/unlock, reset expiry/reuse, session revocation, regression journey. | 2026-12-08 | 2026-12-08 | High | 2 (est.) | AI Builder | Done |

**Milestone total:** 20 h (est.) — within the 16–24 h proposal estimate.
**Sign-off:** Owner + technical reviewer; evidence is the passing test suite, a browser check, and the migration diff.

**M1 evidence (recorded 2026-12-08):**
- Code: `apps/api/src/auth/*` (username-or-email login, lockout, login history, refresh rotation with reuse detection, change/forgot/reset password), `apps/api/src/users/*` (create, edit, status, lock/unlock, admin reset, assignments, sessions, login history, activity), `apps/api/src/common/request-context.*` (IP/user-agent/request ID), `apps/api/prisma/schema.prisma` and `apps/api/prisma/migrations/20261208000000_employee_accounts/` (expand-only migration + manual rollback), `apps/admin-web/src/App.tsx` (Users screen with list/filter, create, detail tabs and actions).
- Tests: `npm.cmd --workspace @ph-marketplace/api test` — 15 suites, 63 tests, all passing, including the borrower journey regression and new HTTP tests for username login, unauthorized user admin, unique usernames, deactivation, single-use reset, and audit request metadata.
- Checks: API `typecheck` clean; admin-web `typecheck` and `build` clean; `prisma validate` and `prisma generate` clean with a placeholder `DATABASE_URL`.
- Browser check: signed in as `admin`, created employee `portal.tester`, saw filters/list, profile/roles/sessions/login history/activity tabs, admin reset showing a one-time temporary password, and `users.created` / `users.password_reset_issued` in Activity.
- Not done yet: migration not applied (no staging PostgreSQL); self-service reset email not configured (sandbox returns the token); limit values remain SAMPLE (M3/D-09).

---

**M2–M4 evidence (recorded 2026-12-08):**

- Code: `apps/api/src/access/*` (module/action catalogue, role CRUD, matrix with immediate backend permission sync, approval policy CRUD with band-overlap validation), `apps/api/src/store/store.service.ts` (role/module access records, approval policies, workflow applications/actions/payments, ten SAMPLE demo roles/users/applications/policies), `apps/api/src/workflow/*` (create/submit/investigate/recommend/manager/final decisions, down-payment confirmation, release, disbursement, payment recording, self-approval / stage-order / limit / reason enforcement, role dashboards and pending queues, audit of every action), `apps/api/prisma/schema.prisma` and `apps/api/prisma/migrations/20261209000000_rbac_workflow/` (expand-only migration for `role_module_access`, `approval_policies`, `workflow_applications`, `workflow_actions`, `workflow_payments`), `apps/admin-web/src/access-screens.tsx` and `apps/admin-web/src/workflow-screens.tsx` (access matrix editor, role creation, authority-policy editing, demo user switcher, workflow overview/queues/application detail with stage actions, product configuration, audit trail screen in `App.tsx`).
- Seeds: ten SAMPLE demo accounts (`superadmin`, `sysadmin`, `branchmanager`, `loanofficer`, `investigator`, `analyst`, `seniorapprover`, `cashier`, `collector`, `auditor`) with demo password `Demo123!`; required applications `CL-2026-001/002/003` and `AF-2026-001/002/003` at the required stages; SAMPLE policies ₱50,000 (branch) / ₱100,000 (final) for cash and ₱30,000 (branch) / ₱150,000 (final) for item financing.
- Tests: `npm.cmd --workspace @ph-marketplace/api test` — 17 suites, 78 tests, all passing, including the new workflow integration suite (demo accounts, seeded stages, route permission denial, full cash workflow, stage skip blocked, limit bypass blocked, self-approval blocked, missing rejection reason blocked, release gating on approval + down payment, disbursement gating, matrix change applied to enforcement, role queues) and the access-control suite (catalog permission, custom role creation, super-admin role protection, policy band overlap rejection, policy update).
- Checks: API `typecheck` clean; admin-web `typecheck` clean; `prisma validate`/`generate` clean (pending, no staging `DATABASE_URL`).
- Browser check (2026-12-08, dev servers on :4000/:5173): signed in as `sysadmin` via the login form, opened Access Control (full role × module matrix with editable level/scope selects, zero console errors), switched to `branchmanager` with the demo switcher, and saw the manager queue with exactly the seeded items (CL-2026-002 ₱50,000 and AF-2026-003 ₱14,400); opening AF-2026-003 exposed manager actions with `managerCanApprove: true`. A 403 bug found during this check (Workflow/Access screens loading admin-only config for non-admin roles) was fixed by relaxing `GET /workflow/config` to `applications:view` and making both screens tolerate individually denied resources.
- Not done yet: migration not applied (no staging PostgreSQL); M5 cutover items; limit values remain SAMPLE (D-09).

**Sign-off request:** M2–M4 demo scope is implemented and verified against the requirements (ten SAMPLE accounts, role matrix with backend enforcement, configurable authority bands, both workflows with all guard rules, role dashboards, audit). Awaiting owner review; M5 cutover (migration rehearsal, amendment/reversal, database grants) remains gated on staging PostgreSQL.

---

**Interactive demo environment evidence (recorded 2026-12-08):**

- Backend: `apps/api/src/demo/*` (management dashboard with KPI cards, six chart series, recent activity, pending tasks and entity/date filters; borrower registry; KYC document list with resubmission; loan accounts with repayment schedules; payment ledger; collections indicators and follow-up; 21 reports calculated from the same demo records with entity/date/status/search filters; SAMPLE settings read/update), workflow extensions in `apps/api/src/workflow/*` (amortization schedule, payment receipts, duplicate-reference blocking, authorized payment reversal with audit, collection attempts with promise-to-pay/escalation, KYC documents and collection history in the application detail), `apps/api/src/access/*` (demo data reset with confirmation, preserving sessions), and `apps/api/src/store/store.service.ts` (coop borrowers/applications, KYC documents, mirrored applications/loan accounts/disbursements/payments, collection cases and activities, complaints, privacy requests, breach incident, KYC Officer role/account).
- Portal: `apps/admin-web/src/demo-screens.tsx` (Dashboard, KYC, Loans, Payments, Collections, Reports, Settings) wired into the existing navigation alongside the preserved legacy tools; reset control in Access Control.
- Scenarios: the five walkthroughs are documented in `docs/Demo-Environment.md` and match the seeded references.
- Tests: `npm.cmd --workspace @ph-marketplace/api test` — 18 suites, 87 tests, all passing, including the new demo suite (dashboard across both entities, borrower creation, KYC verify/resubmit, loan schedules and receipts, duplicate payment and reversal authorization, collection promise/escalation, all 21 reports, settings update/validation, and demo reset with session preservation).
- Checks: API typecheck clean; admin-web typecheck and production build clean.
- Browser check: signed in as `superadmin`, dashboard rendered KPIs (21 borrowers, 20 applications, ₱129,329.78 portfolio, ₱45,570.22 collections), all modules (KYC, Loans, Payments, Collections, Reports, Settings, Access Control) opened without console errors, and the demo reset ran through its confirmation dialog with the session preserved afterwards.

---

## M2. Configurable RBAC

**Target:** Confirm directly after M1 sign-off | **Status:** In Development (code complete, awaiting sign-off)
**Description:** Turn seeded roles into a configurable permission system with a module/action catalogue, role CRUD, a permission matrix, rank-based escalation guards, and permission-aware navigation.
**Deliverables:** permission metadata; system and custom roles including Senior Manager; role/permission APIs; Roles screen; menu and route guards; negative tests.
**Acceptance:** Proposal v0.1 §12 Phase 2 criteria — custom role creation, API denial, no self-elevation, no grant above own permissions, last Super Administrator protection, audit of changes.

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| T2.1 | Add `module`/`action`/`isSystem` metadata to permissions and map the existing 32 codes without breaking current guards. | After M1 sign-off | After 3 h (est.) | High | 3 (est.) | AI Builder | To Do |
| T2.2 | Add role fields (`isSystem`, `rank`, `description`, `isAssignable`); seed system roles including Senior Manager; write the migration. | After T2.1 | After 2 h (est.) | High | 2 (est.) | AI Builder | To Do |
| T2.3 | Implement `RolesService`: CRUD, clone, permission matrix, impact preview, rank rules, system-role protection, and audit. | After T2.2 | After 4 h (est.) | High | 4 (est.) | AI Builder | To Do |
| T2.4 | Extend assignment APIs and `buildContext` for effective permissions, entity/branch scope, and immediate revocation. | After T2.3 | After 3 h (est.) | High | 3 (est.) | AI Builder | To Do |
| T2.5 | Build the Roles and Permissions screen: role list, clone/new, grouped matrix, impact preview, save confirmation. | After T2.3 | After 4 h (est.) | High | 4 (est.) | AI Builder | To Do |
| T2.6 | Add permission-aware menu generation, route guards, and the Access Denied view. | After T2.5 | After 2 h (est.) | High | 2 (est.) | AI Builder | To Do |
| T2.7 | Tests: unauthorized module/action, privilege escalation, self-role change, last-super-admin, entity/branch scope, role-change audit. | After T2.4, T2.6 | After 3 h (est.) | High | 3 (est.) | AI Builder | To Do |

**Milestone total:** 21 h (est.) — within the 16–24 h proposal estimate.
**Sign-off:** Owner + technical reviewer; evidence is the RBAC and escalation test suite plus a browser check.

---

## M3. Approval policies and limits

**Target:** Confirm directly after M2 sign-off | **Status:** In Development (code complete, awaiting sign-off)
**Description:** Add versioned approval policies, ordered stages, amount/product/branch selection, and user/role/branch/product limits. Seed SAMPLE policies, including the Senior Manager tier.
**Deliverables:** policy/stage/limit models and migration; policy service with validation and simulation; limit resolution with legacy compatibility; policy and limit screens; tests.
**Acceptance:** Proposal v0.1 §12 Phase 3 criteria — create/validate/simulate/activate a policy, exactly one match or a clear error, user limit overrides role limit, invalid final/release order blocked.

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| T3.1 | Add `ApprovalPolicy`, `ApprovalPolicyStage`, and `UserApprovalLimit` models; write the expand-only migration. | After M2 sign-off | After 3 h (est.) | High | 3 (est.) | AI Builder | To Do |
| T3.2 | Implement `ApprovalPoliciesService`: CRUD, versioning, stage order, activation/supersede, and audit. | After T3.1 | After 4 h (est.) | High | 4 (est.) | AI Builder | To Do |
| T3.3 | Implement policy selection by entity, amount, product/kind, branch, priority, and effective date; return one match or a typed configuration error. | After T3.2 | After 3 h (est.) | High | 3 (est.) | AI Builder | To Do |
| T3.4 | Implement effective limit resolution (user > role; product/branch > entity-wide) and legacy `approval_limits` compatibility. | After T3.1 | After 3 h (est.) | High | 3 (est.) | AI Builder | To Do |
| T3.5 | Add validation and simulation endpoints: required roles, authority bands, final stage, release order, and sample amounts. | After T3.3, T3.4 | After 2 h (est.) | High | 2 (est.) | AI Builder | To Do |
| T3.6 | Seed SAMPLE policies and limits: ≤ ₱50,000; ₱50,000.01–₱200,000; > ₱200,000 with Senior Manager; mark all as SAMPLE pending D-09. | After T3.2 | After 2 h (est.) | High | 2 (est.) | AI Builder | To Do |
| T3.7 | Build policy builder, simulator, and limits screens; show validation errors before activation. | After T3.5 | After 5 h (est.) | High | 5 (est.) | AI Builder | To Do |
| T3.8 | Tests: amount/type/branch routing, ambiguous/no-match errors, over-limit rejection, user-vs-role precedence, invalid stage order. | After T3.5, T3.7 | After 3 h (est.) | High | 3 (est.) | AI Builder | To Do |

**Milestone total:** 25 h (est.) — 1 h above the proposal's 16–24 h range; absorbed by using the upper bound or trimming the screen polish. Flagged for approval.
**Sign-off:** Owner + technical reviewer; evidence is the validation/simulation output and the policy test suite.

---

## M4. Workflow engine and role dashboards

**Target:** Confirm directly after M3 sign-off | **Status:** In Development (code complete, awaiting sign-off)
**Description:** Add workflow instances, stage instances, append-only approval actions, the transition engine, the pending queue, role dashboards, and the legacy compatibility adapter.
**Deliverables:** workflow models and migration; `WorkflowService`; concurrency control; return/resubmit; pending and dashboard endpoints; My Approvals and detail screens; notifications; tests.
**Acceptance:** Proposal v0.1 §12 Phase 4 criteria — correct stage sequence, no skipping, no self-approval, required reasons/comments, complete history, immutable approvals, release gating, correct per-role queues, concurrency safety, legacy regression.

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| T4.1 | Add `ApprovalInstance`, `ApprovalStageInstance`, and `ApprovalAction` models; write the expand-only migration and indexes. | After M3 sign-off | After 4 h (est.) | High | 4 (est.) | AI Builder | To Do |
| T4.2 | Implement instance creation and stage transitions: submit, review, recommend, approve, reject, return, release; enforce stage order. | After T4.1 | After 6 h (est.) | High | 6 (est.) | AI Builder | To Do |
| T4.3 | Enforce authority, limits, creator≠approver, distinct approvers, co-approval, and branch/entity scope at action time. | After T4.2 | After 4 h (est.) | High | 4 (est.) | AI Builder | To Do |
| T4.4 | Add transaction/row-lock handling, stage version checks, duplicate-action constraints, and `409` responses. | After T4.3 | After 3 h (est.) | High | 3 (est.) | AI Builder | To Do |
| T4.5 | Implement return-for-correction and resubmission as a new instance revision; preserve prior history. | After T4.3 | After 3 h (est.) | High | 3 (est.) | AI Builder | To Do |
| T4.6 | Implement the pending-approval query and role-aware dashboard summaries with entity/branch scope. | After T4.3 | After 3 h (est.) | High | 3 (est.) | AI Builder | To Do |
| T4.7 | Add the legacy compatibility adapter for `offer`, `approve`, and `reject`; delegate to the engine; add the per-entity workflow flag (`legacy` default). | After T4.2 | After 3 h (est.) | High | 3 (est.) | AI Builder | To Do |
| T4.8 | Add notifications for submitted, returned, approved, rejected, and released; ensure dead-end errors are actionable. | After T4.7 | After 2 h (est.) | Medium | 2 (est.) | AI Builder | To Do |
| T4.9 | Build My Approvals, approval detail with timeline, and role dashboard cards; handle empty/denied/expired states. | After T4.6 | After 5 h (est.) | High | 5 (est.) | AI Builder | To Do |
| T4.10 | Tests: full workflow matrix, skip/self/distinct/limit/reason/concurrency, per-role queues, legacy journey regression. | After T4.7, T4.9 | After 5 h (est.) | High | 5 (est.) | AI Builder | To Do |

**Milestone total:** 38 h (est.) — within the 24–40 h proposal estimate.
**Sign-off:** Owner + technical reviewer; evidence is the workflow test matrix and the legacy regression suite.

---

## M5. Hardening, migration and cutover

**Target:** Confirm directly after M4 sign-off | **Status:** Pending
**Description:** Add amendment/reversal, audit immutability, audit viewer/export, complete the test matrix, rehearse the migration, update documentation, and enable multi-level workflow per entity.
**Deliverables:** amendment/reversal flow; append-only audit enforcement and database grants; audit viewer/export; full test run; staging migration report; updated System Guide, API docs, and maps; cutover record.
**Acceptance:** Proposal v0.1 §12 Phase 5 criteria — audit cannot be changed through the app, amendment has its own approval, all scenarios pass, migration/rollback rehearsed, `multi_level` can be enabled and rolled back, docs updated.

| Task | Description | Start | End | Priority | Est. Hours | Assignee | Status |
|---|---|---|---|---|---|---|---|
| T5.1 | Implement amendment/reversal requests with their own approval instance and an immutable original record. | After M4 sign-off | After 4 h (est.) | High | 4 (est.) | AI Builder | To Do |
| T5.2 | Make audit and approval actions append-only in code; add database grants denying UPDATE/DELETE; document the in-memory limitation. | After M4 sign-off | After 2 h (est.) | High | 2 (est.) | AI Builder | To Do |
| T5.3 | Build the audit viewer with filters, entity scope, and CSV export behind `audit:export`. | After T5.2 | After 3 h (est.) | Medium | 3 (est.) | AI Builder | To Do |
| T5.4 | Run the full automated matrix and browser checks; fix regressions; record evidence. | After T5.1, T5.3 | After 3 h (est.) | High | 3 (est.) | AI Builder | To Do |
| T5.5 | Rehearse the migration and rollback on staging; reconcile user/role/assignment/application counts; write the report. | After T5.4 | After 3 h (est.) | High | 3 (est.) | AI Builder + Owner | To Do |
| T5.6 | Update the System Guide, API documentation, generated maps, and the cutover runbook in the same session as the final code. | After T5.4 | After 2 h (est.) | Medium | 2 (est.) | AI Builder | To Do |
| T5.7 | Enable `multi_level` for one sample entity, monitor, then enable the remaining approved entities; record sign-off and rollback steps. | After T5.5, T5.6 | Confirm directly | High | 2 (est.) | Owner + AI Builder | To Do |

**Milestone total:** 19 h (est.) — within the 12–20 h proposal estimate.
**Sign-off:** Owner + technical reviewer; evidence is the full suite, staging dry run, updated docs, and cutover record.

---

## Summary

| Milestone | Deliverable | Estimate |
|---|---|---|
| M0 | Plan approval and prerequisites | 1.75 h (est.) |
| M1 | Employee accounts and authentication hardening | 20 h (est.) |
| M2 | Configurable RBAC | 21 h (est.) |
| M3 | Approval policies and limits | 25 h (est.) |
| M4 | Workflow engine and role dashboards | 38 h (est.) |
| M5 | Hardening, migration and cutover | 19 h (est.) |
| **Total** | | **124.75 h (est.)** |

The total sits inside the proposal's 84–132 h range. M3 is 1 h above its phase range; the plan proposes absorbing it within the phase rather than changing scope.

---

## Dependencies and blockers

| Item | Affects | Status | Owner | Note |
|---|---|---|---|---|
| WBS approval | M1 start | Done | Owner | Approved 2026-12-08 |
| Team assumption A-05 | All estimates | Confirmed | Owner | Owner + AI builder, sequential |
| Staging PostgreSQL and `DATABASE_URL` | M1 schema validation, M5 dry run | Waiting on owner | Owner | Code and migrations can proceed in the sandbox meanwhile |
| Decision D-09 (approval limits) | Production limits | Open | Owner + counsel | SAMPLE values only until signed |
| Email provider for self-service reset | Optional Q-08 | Not configured | Owner | Admin-issued reset works without it |
| Static demo portal update | Optional Q-07 | Deferred | Owner | Real admin-web is the primary target |

---

## Needs confirmation

- **Headcount and parallelism:** the plan assumes one AI builder plus the owner for review and decisions. More builders could shorten M1–M4 but would require splitting tasks by module and updating assignments.
- **Database timing:** the plan keeps the in-memory sandbox as the default and prepares migrations without applying them. If a staging database is available earlier, T1.2 and T5.5 can validate against it sooner.
- **Sample limit values:** the three bands in the proposal are examples from the request, not approved policy.
- **Senior Manager rank:** the plan places it between Branch Manager and Final Approver, with its own limit row; the final rank order is confirmed in M2.
- **Auditor personal-data access:** the proposal limits the Auditor to reports and audit records; if auditors need application-level evidence, that is a scope change requiring re-approval.

---

## Approval

| Field | Value |
|---|---|
| Decision-maker | Business Owner |
| Document | User Access Management WBS v0.1 |
| Date | 2026-12-08 |
| Decision | Approved — M1 started |
| Conditions | A-05 confirmed as owner + AI builder, sequential; database stays in the sandbox with migrations prepared; limit values remain SAMPLE pending D-09. |

**No implementation task starts until this WBS is accepted.** After acceptance, M1 begins with T1.1; each milestone closes only after its sign-off evidence is recorded.

---

*End of WBS v0.1.*
