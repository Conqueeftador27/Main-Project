# Unified Demo (one browser tab)

Presentation shell that runs the existing **Mobile Borrower Demo** and **Admin Portal** side by side in one tab. The two apps load unchanged in same-origin iframes and keep sharing the demo data service.

This folder is self-contained so it can be deployed on its own: `mobile-demo/`, `admin-portal/` and `shared/` are copies of `prototypes/mobile-demo/`, `prototypes/admin-portal/` and `prototypes/shared/`. When the source demos change, re-copy them here (see below).

## Run

```powershell
# from the repo root
npm run demo:dev
```

Open **http://127.0.0.1:8080/prototypes/demo/**.

The source demos remain available separately at `/prototypes/mobile-demo/` and `/prototypes/admin-portal/`.

## Keeping the copies in sync

`mobile-demo/`, `admin-portal/` and `shared/` here are deployment copies of the sources. Refresh them after changing the demos:

```powershell
robocopy prototypes/mobile-demo prototypes/demo/mobile-demo /E
robocopy prototypes/admin-portal prototypes/demo/admin-portal /E
robocopy prototypes/shared prototypes/demo/shared /E
```

## Controls

| Control | What it does |
|---|---|
| **Borrower App** / **Admin Portal** | Instant switch; both iframes stay loaded (visibility only, no reload) |
| **Reset Demo** | Confirms, restores the original SAMPLE dataset, clears the mobile demo session, reloads both apps |
| **Fullscreen** | Enters presentation mode; requests real browser fullscreen where allowed. Compact bar keeps the switcher, `Exit` leaves. |
| Keyboard | `1` borrower · `2` admin · `F` presentation · `R` reset (when focus is on the shell, not inside an app) |

## How the integration works

- `index.html` embeds `mobile-demo/index.html` and `admin-portal/index.html` in iframes with **no sandbox restrictions**, so scripts, forms, dialogs and `localStorage` all work.
- Both apps use the same origin, so the shared `DemoStore` data (`plm.demo.marketplace.v1`) and its `storage` + `BroadcastChannel` synchronization apply across the two iframes.
- Switching toggles the `hidden` attribute on the stage sections; the browsing contexts (and their state) survive.
- Reset calls `DemoStore.reset()` in the borrower iframe when reachable, falls back to clearing the storage key, removes the demo session, and reloads both frames. It never touches project files or production records.

## Test results (2026-12-12)

| Check | Result |
|---|---|
| Unified demo opens on Borrower App by default | Pass |
| Switch to Admin Portal and back in the same tab | Pass |
| Iframes are not reloaded by switching (window marker survives) | Pass |
| Register a borrower in the mobile app → appears in Admin → Borrowers (`BOR-0005`, 5 of 5) | Pass |
| Reset Demo → revision 1, 4 borrowers, 6 applications, 3 payments, session cleared, both frames reloaded | Pass |
| Fullscreen/presentation toggle, compact bar, exit | Pass (real browser fullscreen is blocked in the embedded test browser; presentation layout verified) |
| Responsive at 360 / 700 / 1280 px: no horizontal overflow, compact header | Pass |
| No console errors from the demo pages | Pass |
| Original demo URLs still work independently | Pass |

Everything is SAMPLE data: no real accounts, money movement or payment gateways.
