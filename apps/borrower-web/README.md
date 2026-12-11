# Borrower Web (M5 scaffold — full build in M14)

Responsive borrower/lender web (React + TypeScript) mirroring the mobile flows FR-10…23. The interactive references are `prototypes/mobile-demo/` and `prototypes/admin-portal/`.

**Current slice (2026-12-06):** OTP sign-in (sandbox code on screen), KYC document uploads with status tracking (PNG/JPEG/PDF ≤5 MB, server magic-byte validated), product quote, apply → affordability → submit, frozen-disclosure acknowledgement, my loans + payment intents with hosted checkout links (provider/staff verification completes them), item catalog financings with delivery confirmation, complaints, and a privacy center (current notice, per-purpose consent grant/withdraw, rights requests with due dates), and a notifications inbox (application/disbursement/payment events, mark read/all). Lender views remain gated on REG-D01 (M12).

**Build note:** esbuild-wasm build + Node dev proxy (`scripts/`) because this machine blocks Rollup's native binary under Vite — same workaround as the admin app.

Run: `npm run borrower:dev` from the repo root (API on :4000 proxied; app dev on :5174).
