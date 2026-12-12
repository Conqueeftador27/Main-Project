'use strict';
try { require('dotenv').config(); } catch {}
const fs = require('node:fs');
const path = require('node:path');
const db = require('../config/db');

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is not set. Copy server/example.env to server/.env and fill it in.');
    process.exit(1);
  }
  const sqlPath = path.join(__dirname, '..', '..', 'database', 'schema.sql');
  await db.query(fs.readFileSync(sqlPath, 'utf8'));
  console.log('[migrate] schema applied from', sqlPath);
  await db.closePool();
}
main().catch(async (err) => { console.error('[migrate] failed:', err.message); await db.closePool(); process.exit(1); });
