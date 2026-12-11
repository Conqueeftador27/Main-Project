# Mobile (M13 scaffold — full build in M13)

React Native + Expo + TypeScript borrower/lender app (FR-10…23). The interactive reference is `prototypes/mobile-demo/`.

**Current slice (2026-12-06):** dependencies installed standalone (not in root workspaces) and `tsc --noEmit` clean. `App.tsx` implements the borrower flow against the sandbox API: health check, OTP sign-in (sandbox code on screen), product quote, application draft → affordability → submit, frozen-disclosure acknowledgement, my-loans with payment intents + hosted checkout links, item catalog financings with delivery confirmation, privacy center (notice, consent toggles, rights requests), complaints, identity-document uploads (picker → vault with status tracking), and a notifications inbox (mark read/all). Emulator/device verification happens at M13 proper — no Android SDK/Xcode exists on this machine. Set `API_BASE` in `App.tsx` for your emulator (Android emulator: `http://10.0.2.2:4000/api/v1`).
