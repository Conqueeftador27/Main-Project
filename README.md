# Mobile Lending Marketplace Demo

Static, white-label demo of a mobile lending marketplace for the Philippine market: a phone-framed borrower app and a staff admin portal that share one sample data store. All data is simulated (SAMPLE). No backend, no database, no real payments.

## Run it

```powershell
npm run demo:dev     # http://127.0.0.1:8080  (unified demo)
npm run demo:test    # shared data store tests (headless)
```

- Unified demo: `/`
- Borrower app (phone-framed): `/mobile-demo/`
- Admin portal: `/admin-portal/`

Both interfaces must be served from the same origin for the shared store and cross-tab sync to work. Opening a single file by double-click also works for one tab.

## Layout

| Path | What it is |
|---|---|
| `index.html`, `app.js`, `styles.css` | Unified demo shell: switch between the two apps in iframes |
| `mobile-demo/` | Borrower app |
| `admin-portal/` | Staff admin portal |
| `shared/` | Shared demo data store (`demo-store.js`) and its reference |
| `404.html`, `favicon.svg`, `favicon.ico` | Error page and tab icon |
| `docs/` | Approved demo briefs and the integration report |
| `scripts/` | Local dev server and store tests |

## Deploy

Pushing to `main` publishes the files above to GitHub Pages (`.github/workflows/deploy-demo-pages.yml`).

## History

The earlier product work (NestJS API, admin and borrower web apps, Expo mobile app, regulatory and design documents) is kept on the `archive` branch.
