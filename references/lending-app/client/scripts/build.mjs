/**
 * Client build/dev server using esbuild-wasm (pure WebAssembly bundler).
 * Why not Vite/Rollup: on the development machine used for this project,
 * Windows Application Control blocks Rollup's unsigned native .node binary
 * (ERR_DLOPEN_FAILED). esbuild-wasm needs no native binary, so the build
 * runs anywhere Node 20+ runs. `node scripts/build.mjs` writes dist/;
 * `--serve` also serves dist/ on :5173 with /api proxied to the API on :4000
 * and rebuilds on source changes (refresh the browser to see them).
 */
import * as esbuild from 'esbuild-wasm';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const dist = path.join(root, 'dist');
const serve = process.argv.includes('--serve');

// The Node entry of esbuild-wasm locates esbuild.wasm itself; the wasmURL
// option is browser-only and throws under Node.
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

await esbuild.initialize({});

function writeIndexHtml() {
  const template = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const html = template
    .replace('<script type="module" src="/src/main.jsx"></script>',
      '<link rel="stylesheet" href="/app.css" />\n    <script src="/app.js" defer></script>')
    .replace('<div id="root"></div>', '<div id="root"></div>');
  fs.mkdirSync(dist, { recursive: true });
  fs.writeFileSync(path.join(dist, 'index.html'), html);
  const notFound = path.join(root, 'public', '404.html');
  if (fs.existsSync(notFound)) fs.copyFileSync(notFound, path.join(dist, '404.html'));
}

const options = {
  entryPoints: [path.join(root, 'src', 'main.jsx')],
  bundle: true,
  outfile: path.join(dist, 'app.js'),
  platform: 'browser',
  format: 'iife',
  jsx: 'automatic',
  target: 'es2022',
  define: { 'process.env.NODE_ENV': serve ? '"development"' : '"production"' },
  minify: !serve,
  sourcemap: serve,
  logLevel: 'info',
  plugins: [{
    name: 'write-index-html',
    setup(build) {
      build.onEnd(() => { try { writeIndexHtml(); } catch (e) { console.error(e); } });
    },
  }],
};

if (!serve) {
  await esbuild.build(options);
  console.log('[client] built dist/app.js (+ app.css, index.html)');
  esbuild.stop();
} else {
  const ctx = await esbuild.context(options);
  await ctx.watch();
  console.log('[client] watching sources; serving http://127.0.0.1:5173 (refresh after a rebuild)');
  const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.map': 'application/json', '.svg': 'image/svg+xml' };
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1:5173');
    if (url.pathname.startsWith('/api/')) {
      const proxy = http.request(
        { host: '127.0.0.1', port: 4000, path: url.pathname + url.search, method: req.method, headers: req.headers },
        (up) => { res.writeHead(up.statusCode, up.headers); up.pipe(res); },
      );
      proxy.on('error', () => { res.writeHead(502, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'API is not running. Start it with npm run dev:server' })); });
      req.pipe(proxy);
      return;
    }
    const rel = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    const file = path.join(dist, rel);
    if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(fs.readFileSync(path.join(dist, 'index.html')));
      return;
    }
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  server.listen(5173, '127.0.0.1');
}
