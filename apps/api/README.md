# API — M5 Backend Foundation (sandbox slice)

NestJS modular monolith in sandbox mode: in-memory store seeded with SAMPLE entity/license/OLP and users. No lender marketplace or production pricing (blocked on REG-D01/D02/D03). PostgreSQL wiring lands with the M3 field catalogue + provisioning; the health endpoint reports `not_configured` until `DATABASE_URL` is set, then probes real connectivity.

## Run (local, sandbox)

```powershell
npm.cmd install        # from repo root (workspaces)
npm.cmd run api:dev    # http://127.0.0.1:4000/api/v1
```

Seed logins (sandbox only, override via env): `admin` or `admin@example.com` / `Admin123!`, `loan.officer` or `loan.officer@example.com` / `Loan123!`, `dpo` or `dpo@example.com` / `Dpo123!`, `borrower@example.com` / `Borrower123!`. OTP requests return `sandboxCode` outside production.

Session behaviour (env-overridable): access token 15 minutes; refresh 14 days; admin idle timeout 30 minutes (`AUTH_SESSION_IDLE_MINUTES`); absolute session 12 hours (`AUTH_SESSION_ABSOLUTE_HOURS`); password-reset token 30 minutes (`AUTH_PASSWORD_RESET_TTL_MINUTES`). Suspend, deactivate, lock, password reset and role changes revoke sessions immediately.

## Endpoints (sandbox build — M5–M11 + M15 slices + M1 employee accounts)

- `GET /api/v1/health`
- `POST /api/v1/auth/register`, `POST /api/v1/auth/login` (accepts `usernameOrEmail` or legacy `email`), `POST /api/v1/auth/otp/request`, `POST /api/v1/auth/otp/verify`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `POST /api/v1/auth/password/change|forgot|reset`, `GET /api/v1/auth/me`
- Staff MFA (TOTP): `POST /api/v1/auth/mfa/enroll`, `POST /api/v1/auth/mfa/enable`, `POST /api/v1/auth/mfa/verify` — once enabled, password login returns `{requiresMfa, mfaToken}` (5 min) instead of tokens
- `GET/POST /api/v1/entities`, `GET /api/v1/entities/:id`, `GET /api/v1/entities/:id/license-display`, `PUT /api/v1/entities/:id/license`, `GET/POST /api/v1/entities/:id/olps`, `GET /api/v1/entities/:id/approval-limits`, `POST /api/v1/entities/:id/approval-check` (SAMPLE seed limits until D-09)
- `GET /api/v1/audit-logs`
- Identity (M6): `GET /api/v1/identity/profile`, `POST /api/v1/identity/accounts`, `POST/GET /api/v1/identity/documents`, `GET /api/v1/identity/documents/queue`, `POST /api/v1/identity/documents/:id/review`, `GET /api/v1/identity/documents/:id/signed-url`, `GET /api/v1/identity/documents/:id/content?token=…` (magic-byte validated, SHA-256 hashed)
- Consents/privacy (M6): `POST/GET /api/v1/identity/consents`, `GET /api/v1/identity/consents/current|check`, `GET /api/v1/identity/privacy-notices/current`, `POST/GET /api/v1/identity/privacy-requests`, `GET /api/v1/admin/privacy-requests`, `POST /api/v1/admin/privacy-requests/:id/acknowledge|complete`, `GET/POST /api/v1/admin/breach-incidents`, `POST /api/v1/admin/breach-incidents/:id/steps/:stepKey/complete`
- Pricing/disclosure (M7 sandbox engine, SAMPLE terms): `GET/POST /api/v1/pricing/products`, `POST /api/v1/pricing/products/:id/versions`, `POST /api/v1/pricing/products/:productId/versions/:versionId/activate`, `POST /api/v1/pricing/quote`, `POST /api/v1/pricing/disclosures`, `GET /api/v1/pricing/disclosures/:id`, `POST /api/v1/pricing/disclosures/:id/acknowledge` — MC 14 ceilings hard-block covered offers; production terms gated on REG-D02/D03
- Applications (M8 sandbox): `POST/GET /api/v1/applications`, `GET /api/v1/applications/:id`, `POST /api/v1/applications/:id/affordability|submit|appeal|offer|approve|reject` — affordability fail auto-declines at submit (appealable); approval requires acknowledged disclosure + maker≠checker + limit/co-approval checks
- Loans (M9 sandbox): `GET /api/v1/loans`, `GET /api/v1/loans/:id`, `POST /api/v1/loans/book`, `GET /api/v1/loans/disbursements`, `POST /api/v1/loans/disbursements/:id/confirm` (maker≠checker; initiation via `PAYMENTS_PROVIDER` adapter — sandbox default, `paymongo` needs `PAYMONGO_*` env), `POST /api/v1/loans/disbursements/webhook/paymongo` (signature-verified, deduped; needs `PAYMONGO_WEBHOOK_SECRET`)
- Payments (M10 sandbox): `POST /api/v1/payments/intents`, `POST /api/v1/payments/:id/checkout-session`, `POST /api/v1/payments/webhooks/paymongo` (signature-verified) + `POST /api/v1/payments/webhooks/simulated`, `GET /api/v1/payments`, `GET /api/v1/payments/:id`, `POST /api/v1/payments/:id/reverse` — idempotent intents/webhooks, fee→interest→principal allocation (SAMPLE v1 pending D-07), hosted checkout via the provider adapter
- Items (M11 sandbox): `GET/POST /api/v1/items/merchants`, `GET/POST /api/v1/items/catalog`, `POST /api/v1/items/catalog/:id/stock`, `GET/POST /api/v1/items/financings`, `POST /api/v1/items/financings/:id/deliver|link-loan|transfer-ownership` (legal form gated on REG-D09)
- Notifications: `GET /api/v1/notifications`, `POST /api/v1/notifications/read-all`, `POST /api/v1/notifications/:id/read` (own-only; emitted on application submit/approve/reject, disbursement, verified payment)
- User admin (M1): `GET/POST /api/v1/admin/users`, `GET /api/v1/admin/users/options`, `GET/PATCH /api/v1/admin/users/:id`, `POST /api/v1/admin/users/:id/status|lock|unlock|password-reset`, `PUT /api/v1/admin/users/:id/assignments`, `GET /api/v1/admin/users/:id/sessions|login-history|activity`, `DELETE /api/v1/admin/users/:id/sessions/:sessionId` (entity-scoped; secret-free responses; self status/lock/role changes blocked; temporary password shown once)
- Complaints/collections/reports (M15 sandbox): `POST/GET /api/v1/complaints`, `GET /api/v1/complaints/stats`, `POST /api/v1/complaints/:id/acknowledge|suspend-charges|escalate|resolve`, `POST/GET /api/v1/collections/cases`, `POST/GET /api/v1/collections/cases/:id/activities`, `GET /api/v1/reports/complaint-statistics|aging`

Conventions: roles/permissions are assigned server-side only (client-sent role fields are stripped); entity scoping is enforced in services; every mutation writes an audit record. Pricing/disclosure rules and lender-solicitation flows stay behind their counsel gates (REG-D02/D03 production terms; REG-D01 marketplace) — sandbox SAMPLE terms power the M7 engine.
