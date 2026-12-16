# Mobile Lending Marketplace Demo

Static, white-label demo of a mobile lending marketplace for the Philippine market: a phone-framed borrower app and a staff admin portal that share one sample data store. All data is simulated (SAMPLE). No backend, no database, no real payments.

## Run it

```powershell
npm run demo:dev     # http://127.0.0.1:8080  (unified demo)
npm run demo:test    # shared data store tests (headless)
```

The demo is one file, `index.html`, with its CSS and JavaScript inside. It holds three parts: the presentation shell, the shared data store (`<script id="demo-store">`) and the two apps (borrower and admin), each in a `<script type="text/html">` template that loads into an iframe. Inside a template, `<\/script` stands for `</script`.

Double-clicking `index.html` also works.

## Layout

| Path | What it is |
|---|---|
| `index.html` | The whole demo: shell, shared data store, borrower app, admin portal |
| `404.html`, `favicon.svg`, `favicon.ico` | Error page and tab icon |
| `docs/` | Approved demo briefs, integration report, shared data reference |
| `scripts/` | Local dev server and store tests |

## Deploy

Pushing to `main` publishes `index.html`, `404.html` and the icons to GitHub Pages (`.github/workflows/deploy-demo-pages.yml`).

## History

The earlier product work (NestJS API, admin and borrower web apps, Expo mobile app, regulatory and design documents) is kept on the `archive` branch.
