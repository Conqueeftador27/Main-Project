# Deployment Guide (SAMPLE Demo)

**Date:** 2026-12-12
**Target:** Public HTTPS deployment of the Unified Demo (`prototypes/demo/`).

## 1. What kind of application is this?

**Static frontend application.** The two interfaces are plain HTML/CSS/JavaScript and communicate through the browser-side shared data service (`prototypes/shared/demo-store.js`, localStorage + BroadcastChannel).

- The NestJS API in `apps/api/` is **not used** by these prototypes, so no backend or database is required to deploy this demo.
- There is no build step for the app itself. `npm run demo:build` only assembles a clean static bundle.
- No environment variables, API base URLs, database connections or CORS configuration are needed.
- No payment gateway is connected; all financial figures are simulated SAMPLE values.

## 2. Hosting recommendation

| Option | Fit | Cost |
|---|---|---|
| **Netlify** (recommended) | Static hosting, free HTTPS, drag-and-drop or CLI, easy custom domain | Free tier is enough |
| **Cloudflare Pages** | Static hosting, generous free bandwidth | Free tier |
| **Vercel** | Static hosting, CLI or Git integration | Free tier |
| **GitHub Pages** | `.github/workflows/deploy-demo-pages.yml` publishes the self-contained `prototypes/demo/` at the site root | Free |

There is no paid hosting decision to make for this demo: any of the free tiers is sufficient. A custom domain (optional) costs roughly ₱600–900 / $10–15 per year from a registrar; the hosting providers give a free HTTPS subdomain (for example `ph-lending-demo.netlify.app`).

## 3. Build the deployment bundle

```powershell
node scripts\build-demo.mjs      # or: npm.cmd run demo:build
```

Output: `dist-demo/`

```
dist-demo/
├── index.html                     ← redirects to prototypes/demo/
└── prototypes/                    ← the complete demo (all 5 subfolders)
    ├── demo/                      ← Unified Demo
    ├── borrower-demo/
    ├── mobile-demo/
    ├── admin-portal/
    └── shared/
```

No `node_modules`, docs, `.env` files or secrets are copied.

### GitHub Pages (the `maindemolending.nes.theloftitsolutions.com` site)

In the repository's **Settings → Pages**, set **Build and deployment → Source** to
**GitHub Actions**. Push `main` (or run **Deploy unified demo to GitHub Pages**
manually from the Actions tab). The workflow publishes `prototypes/demo/` at `/`,
adds `.nojekyll`, excludes the copied borrower's different `CNAME`, and includes
the root `CNAME` only if it exists. Deleting the repository's root `CNAME` will
not fail the build; set the custom domain in **Settings → Pages** if you want
to serve it there. The homepage is then the unified demo, not the repository README.

Check `/`, `/mobile-demo/index.html`, `/admin-portal/index.html`, and
`/shared/demo-store.js` on the custom domain after the deployment completes.
The hash links `/#borrower` and `/#admin` switch the two interfaces.

## 4. Deploy (Netlify)

**Option A — drag and drop (no CLI, no Git):**
1. Build the bundle (section 3).
2. Open <https://app.netlify.com/drop> in a browser and sign in.
3. Drag the whole `dist-demo` folder onto the drop area.
4. Netlify returns a public HTTPS URL such as `https://ph-lending-demo.netlify.app`.

**Option B — CLI:**

```powershell
npx netlify-cli deploy --prod --dir=dist-demo
```

The first run asks you to log in (it opens a browser) and choose a team/site.

**Option C — Git integration:** connect the repository to Netlify. `netlify.toml` already sets:

```toml
[build]
  command = "node scripts/build-demo.mjs"
  publish = "dist-demo"
```

**Alternatives:**

```powershell
# Vercel
npx vercel deploy --prod dist-demo

# Cloudflare Pages
npx wrangler pages deploy dist-demo --project-name=ph-lending-demo
```

## 5. Public URL structure (preserved)

| Page | URL |
|---|---|
| Unified Demo | `https://YOUR-DOMAIN.com/prototypes/demo/` |
| Borrower App | `https://YOUR-DOMAIN.com/prototypes/demo/#borrower` |
| Admin Portal | `https://YOUR-DOMAIN.com/prototypes/demo/#admin` |
| Standalone borrower demo | `https://YOUR-DOMAIN.com/prototypes/borrower-demo/` |
| Individual prototypes | `.../prototypes/mobile-demo/` and `.../prototypes/admin-portal/` |

Direct access and refresh work because every route is a real folder with an `index.html`; the app switching uses URL hashes.

## 6. Demo data behaviour (important)

- Each **browser** has its own demo data in `localStorage` (`plm.demo.marketplace.v1`). Within one browser, the Borrower App and Admin Portal in the unified demo share it and synchronize live.
- Different visitors or devices **do not** share data. That is an isolated per-visitor sandbox, which is usually desirable for a stakeholder demo.
- The brief asks not to rely on localStorage for synchronization *between different users or devices*. Satisfying that would require deploying the backend API and a shared database and adapting the prototype store to it. That is a separate, larger build; the current static demo cannot provide cross-device shared state.

## 7. Security notes

- All records are fictional SAMPLE data. No real customer information, payment gateway or money movement is involved.
- The Admin Portal is a **simulated interface**: its actions only change local demo data, so there are no real administrative operations to protect. It has no real authentication (the static demo never had one).
- If an access gate is wanted for presentation purposes (for example a demo passcode before the Admin Portal), say so; it would be clearly labelled as presentation-only, not real security.
- No secrets are required for this deployment. Do not commit tokens or `.env` files (`.gitignore` already excludes them).

## 8. Verification already done

- Shared data store: `npm run demo:test` → 10/10 passing.
- Browser end-to-end flows (registration, applications, approval, product management, payments, synchronization, reset) verified in the local environment.
- Built bundle served from `dist-demo`: Unified Demo, Borrower App, Admin Portal and all CSS/JS assets return HTTP 200 and render correctly.

## 9. To finish the public deployment

I cannot publish to a hosting provider without an account and authorization. Choose one:

1. **You deploy:** run section 3, drag `dist-demo` to Netlify Drop, and send me the URL so I can verify it.
2. **I deploy with your authorization:** install/use `npx netlify-cli` (or Vercel/Cloudflare) and complete the interactive login when it opens. Tell me which provider you approve.

Once a URL exists I will run the post-deployment checks (routes, assets, console errors, borrower/admin synchronization, HTTPS).

## 10. Future updates

1. Edit the source under `prototypes/`.
2. Rebuild: `node scripts\build-demo.mjs`.
3. Redeploy (`npx netlify-cli deploy --prod --dir=dist-demo`, or drag the folder again), or connect Git for automatic deploys.
