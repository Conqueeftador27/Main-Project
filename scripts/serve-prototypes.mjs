#!/usr/bin/env node
/* Tiny static dev server for the connected prototype demos.
   Run from the repo root:  npm run demo:dev
   Then open:
     http://127.0.0.1:8080/prototypes/mobile-demo/
     http://127.0.0.1:8080/prototypes/admin-portal/
   Both pages share one origin, so localStorage + cross-tab sync work. */
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = process.env.DEMO_ROOT
  ? path.resolve(process.env.DEMO_ROOT)
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT) || 8080;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".csv": "text/csv; charset=utf-8"
};

const landing = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Philippine Lending Marketplace — connected demos</title>
<style>
  body { margin: 0; font-family: Inter, system-ui, -apple-system, "Segoe UI", sans-serif; background: #f8f2e4; color: #2b1b16; }
  main { max-width: 760px; margin: 0 auto; padding: 2.5rem 1.25rem 4rem; }
  h1 { font-size: clamp(1.6rem, 4vw, 2.2rem); margin: 0 0 .5rem; }
  p { color: #6f5a4e; }
  .cards { display: grid; gap: 1rem; grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr)); margin-top: 1.5rem; }
  a.card { display: block; text-decoration: none; color: inherit; background: #fffdf6; border: 1px solid #e7d7b4; border-radius: 14px; padding: 1.2rem; }
  a.card:hover { border-color: #8f1d22; }
  .mark { display: inline-flex; width: 36px; height: 36px; border-radius: 10px; background: #8f1d22; color: #fff; align-items: center; justify-content: center; font-weight: 700; margin-bottom: .8rem; }
  strong { display: block; font-size: 1.05rem; margin-bottom: .25rem; }
  small { color: #6f5a4e; }
  code { background: #efe3c8; padding: .1rem .35rem; border-radius: 6px; }
  footer { margin-top: 2rem; font-size: .85rem; color: #97826f; }
</style>
</head>
<body>
<main>
  <h1>Philippine Lending Marketplace</h1>
  <p>Connected SAMPLE demos. Both interfaces share one demo data source in your browser, so actions in one appear in the other.</p>
  <div class="cards">
    <a class="card" href="/prototypes/demo/">
      <span class="mark">U</span>
      <strong>Unified Demo (recommended)</strong>
      <small>One tab for both apps: switch between the Borrower App and the Admin Portal, reset the shared data, present fullscreen.</small>
    </a>
    <a class="card" href="/prototypes/mobile-demo/">
      <span class="mark">M</span>
      <strong>Mobile Borrower Demo</strong>
      <small>Register, apply for cash loans and item installments, track status, pay (simulated).</small>
    </a>
    <a class="card" href="/prototypes/admin-portal/">
      <span class="mark">A</span>
      <strong>Admin Portal</strong>
      <small>Borrowers, loan and installment applications, products, payments, dashboard, audit log.</small>
    </a>
  </div>
  <footer>No real accounts, money or payment gateways. All rates and amounts are SAMPLE. Open both demos in separate tabs to see cross-tab synchronization.</footer>
</main>
</body>
</html>`;

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", "http://localhost");
    const pathname = decodeURIComponent(url.pathname);

    if (pathname === "/" || pathname === "/index.html") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      res.end(landing);
      return;
    }

    let filePath = path.normalize(path.join(root, pathname));
    if (filePath !== root && !filePath.startsWith(root + path.sep)) {
      res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Forbidden");
      return;
    }

    let info = await stat(filePath);
    if (info.isDirectory()) {
      filePath = path.join(filePath, "index.html");
      info = await stat(filePath);
    }
    if (!info.isFile()) throw new Error("not a file");

    const data = await readFile(filePath);
    res.writeHead(200, {
      "Content-Type": MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-store"
    });
    res.end(data);
  } catch (error) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
  }
});

server.listen(port, host, () => {
  console.log("Connected demo server running:");
  console.log("  Borrower demo: http://" + host + ":" + port + "/prototypes/mobile-demo/");
  console.log("  Admin portal:  http://" + host + ":" + port + "/prototypes/admin-portal/");
  console.log("Stop with Ctrl+C.");
});
