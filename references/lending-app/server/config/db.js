'use strict';
/**
 * Database config (Coding Standard §3): connection pool from day one,
 * a query helper, a transaction helper, SSL gated behind PGSSLMODE,
 * graceful shutdown. When DATABASE_URL is unset the app runs on the
 * in-memory demo store (see storage/store.js) so it can be tried locally
 * without PostgreSQL; production deploys must set DATABASE_URL.
 */
const { Pool } = require('pg');

let pool = null;

function getPool() {
  if (!process.env.DATABASE_URL) return null;
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.PGSSLMODE === 'on' ? { rejectUnauthorized: true } : false,
      max: 10,
    });
    pool.on('error', (err) => console.error('[db] idle client error:', err.message));
  }
  return pool;
}

function isPostgresMode() {
  return Boolean(getPool());
}

async function query(text, params = []) {
  const p = getPool();
  if (!p) throw new Error('query() called without DATABASE_URL');
  const started = Date.now();
  const result = await p.query(text, params);
  if (process.env.DB_LOG === '1') {
    console.log('[db]', Date.now() - started, 'ms', text.slice(0, 80).replace(/\s+/g, ' '));
  }
  return result;
}

/** Run fn(client) inside a transaction; commit on success, roll back on throw. */
async function withTransaction(fn) {
  const p = getPool();
  if (!p) throw new Error('withTransaction() called without DATABASE_URL');
  const client = await p.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

async function ping() {
  if (!isPostgresMode()) return { mode: 'memory-demo', ok: true };
  await query('SELECT 1');
  return { mode: 'postgres', ok: true };
}

module.exports = { getPool, isPostgresMode, query, withTransaction, closePool, ping };
