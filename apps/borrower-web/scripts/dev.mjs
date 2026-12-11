import * as esbuild from 'esbuild-wasm';
import { createServer, request as httpRequest } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname } from 'node:path';

const port = Number(process.env.PORT ?? 5174);
const apiTarget = 'http://127.0.0.1:4000';

await esbuild.build({
  entryPoints: ['src/main.tsx'],
  bundle: true,
  outdir: 'dist/assets',
  platform: 'browser',
  target: 'es2020',
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"development"' },
  logLevel: 'info',
});

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    const proxy = httpRequest(`${apiTarget}${url.pathname}${url.search}`, { method: req.method, headers: req.headers }, (up) => {
      res.writeHead(up.statusCode ?? 502, up.headers);
      up.pipe(res);
    });
    proxy.on('error', () => { res.writeHead(502, { 'Content-Type': 'application/json' }); res.end('{"message":"API unreachable"}'); });
    req.pipe(proxy);
    return;
  }
  const file = url.pathname === '/' ? 'dist/index.html' : join('dist', url.pathname.slice(1));
  try {
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found — run the build first (npm run build).');
  }
}).listen(port, '127.0.0.1', () => console.log(`Borrower web (dev, no HMR) on http://127.0.0.1:${port} — API proxied to ${apiTarget}`));
