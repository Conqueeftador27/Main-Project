#!/usr/bin/env node
/* Assemble a clean static deployment bundle for the connected demos.
   Run from the repo root:  npm run demo:build
   Output: dist-demo/  (serve it with any static host)

   Only the prototypes are copied: no node_modules, no docs, no secrets.
   The /prototypes/... URL structure is preserved. */
import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "dist-demo");

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await cp(path.join(root, "prototypes"), path.join(out, "prototypes"), { recursive: true });

const landing = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>Philippine Lending Marketplace — Demo</title>
  <meta http-equiv="refresh" content="0; url=prototypes/demo/">
  <style>
    body { margin: 0; min-height: 100dvh; display: grid; place-items: center; background: #efe3c8; color: #2b1b16; font-family: Inter, system-ui, -apple-system, "Segoe UI", sans-serif; padding: 1.5rem; }
    main { max-width: 32rem; background: #fffdf6; border: 1px solid #e7d7b4; border-radius: 14px; padding: 1.5rem; }
    h1 { margin: 0 0 .5rem; font-size: 1.35rem; }
    p { margin: 0 0 .75rem; color: #6f5a4e; }
    a { color: #8f1d22; font-weight: 700; }
  </style>
</head>
<body>
  <main>
    <h1>Philippine Lending Marketplace</h1>
    <p>SAMPLE demonstration environment. Redirecting to the Unified Demo…</p>
    <p><a href="prototypes/demo/">Open the Unified Demo</a></p>
  </main>
</body>
</html>
`;
await writeFile(path.join(out, "index.html"), landing, "utf8");

console.log("Static demo bundle written to: " + out);
console.log("Preview locally:  npx serve dist-demo   (or any static server)");
console.log("Routes: /prototypes/demo/ · /prototypes/borrower-demo/ · /prototypes/mobile-demo/ · /prototypes/admin-portal/");
