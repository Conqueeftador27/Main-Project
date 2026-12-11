# Admin Web (M5 scaffold — full build in M14)

Desktop-first staff portal (React + TypeScript) implementing FR-30…37 against the API. The interactive reference is `prototypes/admin-portal/`.

**Current slice (2026-12-06):** staff sign-in (password + TOTP MFA challenge), dashboard counts, applications queue with frozen-disclosure detail (offer/approve with co-approver/reject), KYC verify/reject queue, loans booking + disbursement confirmation (maker≠checker), payments verification (simulated provider), collections cases with template-bound activities, complaints acknowledge/suspend/resolve, privacy requests + breach steps, reports with CSV download, entity/license display, approval-limit check, and pricing product/version management (create draft + activate), and entity-scoped user administration (suspend/reactivate) — all against the sandbox API.

**Build note:** this machine's Application Control policy blocks Rollup's unsigned native binary (`ERR_DLOPEN_FAILED` under Vite), so builds use **esbuild-wasm** (`scripts/build.mjs`) and the dev server is a small Node proxy (`scripts/dev.mjs`, no HMR). On a machine that allows native binaries, switching back to Vite only touches `scripts/` + `package.json`.

Run: `npm run admin:dev` from the repo root (API on :4000 proxied; admin dev on :5173). Seed login: `admin@example.com` / `Admin123!` (sandbox).
