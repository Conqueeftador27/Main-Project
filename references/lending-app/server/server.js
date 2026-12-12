'use strict';
try { require('dotenv').config(); } catch { /* env vars may come from the host */ }
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { createStore } = require('./storage/store');
const { buildRouter } = require('./routes');
const { errorHandler, notFound } = require('./middleware/errorHandler');
const db = require('./config/db');

async function main() {
  const app = express();
  app.disable('x-powered-by');

  const origins = (process.env.CORS_ORIGIN || 'http://127.0.0.1:5173,http://localhost:5173')
    .split(',').map((s) => s.trim()).filter(Boolean);
  app.use(cors({ origin: origins, credentials: true }));
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(express.json({ limit: '64kb' }));

  const store = await createStore();
  app.use('/api', buildRouter(store));

  // Production: serve the built React client from the same process/port.
  const dist = path.join(__dirname, '..', 'client', 'dist');
  if (fs.existsSync(path.join(dist, 'index.html'))) {
    app.use(express.static(dist, { index: false }));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(dist, 'index.html'));
    });
  }

  app.use('/api', notFound);
  app.use(errorHandler);

  const port = Number(process.env.PORT || 4000);
  const host = process.env.HOST || '127.0.0.1'; // loopback by default (Coding Standard §8)
  const server = app.listen(port, host, () => {
    console.log(`[lending] API on http://${host}:${port}  mode=${db.isPostgresMode() ? 'postgres' : 'memory-demo'}`);
  });

  const shutdown = async () => {
    server.close(async () => { await db.closePool(); process.exit(0); });
    setTimeout(() => process.exit(1), 5000).unref();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
main().catch((err) => { console.error('[lending] failed to start:', err.message); process.exit(1); });
