'use strict';
/**
 * Seed demo accounts into PostgreSQL (requires migrate first).
 * Admin accounts are created ONLY here — never via the public register API.
 * Demo passwords are for local development only; change them before any real deploy.
 */
try { require('dotenv').config(); } catch {}
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { createStore } = require('../storage/store');

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is not set — nothing to seed. The in-memory demo store seeds itself on boot.');
    process.exit(1);
  }
  const store = await createStore();
  for (const demo of [
    { name: 'Amina Otieno', email: 'borrower@example.com', password: 'Borrower123!', role: 'borrower', phone: '+254 700 111 222', employmentType: 'business-owner', monthlyIncomeCents: 185000 },
    { name: 'Daniel Kamau', email: 'daniel@example.com', password: 'Borrower123!', role: 'borrower', phone: '+254 722 333 444', employmentType: 'salaried', monthlyIncomeCents: 140000 },
    { name: 'Grace Mwangi', email: 'officer@example.com', password: 'Officer123!', role: 'admin', phone: '+254 733 555 666', employmentType: 'salaried', monthlyIncomeCents: 220000 },
  ]) {
    const existing = await store.findUserByEmail(demo.email);
    if (!existing) {
      await store.createUser({ ...demo, password: undefined, passwordHash: bcrypt.hashSync(demo.password, 10) });
      console.log('[seed] created', demo.email, `(${demo.role})`);
    } else {
      console.log('[seed] exists ', demo.email);
    }
  }
  console.log('[seed] demo logins (local development only): borrower@example.com / Borrower123! · officer@example.com / Officer123!');
  await db.closePool();
}
main().catch(async (err) => { console.error('[seed] failed:', err.message); await db.closePool(); process.exit(1); });
