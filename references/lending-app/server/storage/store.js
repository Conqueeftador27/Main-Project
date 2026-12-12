'use strict';
/**
 * Storage layer. One interface, two backends:
 *  - PostgresStore (production, DATABASE_URL set) — pooled, transactional
 *  - MemoryStore  (local demo, no DATABASE_URL) — seeded demo accounts/loans
 * The service layer only sees this interface, so either backend enforces
 * the same rules. Borrower scoping is applied in listLoans/getLoan callers
 * via userScope (Coding Standard §3, entity-scoped queries).
 */
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { buildSchedule, addMonths } = require('../utils/amortization');

const newId = () => crypto.randomUUID();

function publicUser(u) {
  if (!u) return null;
  return {
    id: u.id, name: u.name, email: u.email, role: u.role,
    phone: u.phone || '', employmentType: u.employmentType || '',
    monthlyIncomeCents: u.monthlyIncomeCents || 0, createdAt: u.createdAt,
  };
}

/** Allocate a payment against unpaid installments, earliest due first. */
function allocate(installments, amountCents) {
  const sorted = [...installments].sort((a, b) => a.seq - b.seq);
  const plan = [];
  let left = amountCents;
  for (const inst of sorted) {
    if (left <= 0) break;
    const owed = inst.paymentCents - inst.paidCents;
    if (owed <= 0) continue;
    const delta = Math.min(owed, left);
    plan.push({ installmentId: inst.id, seq: inst.seq, deltaCents: delta, paidCents: inst.paidCents + delta, paymentCents: inst.paymentCents });
    left -= delta;
  }
  return { plan, unappliedCents: left };
}

function enrichLoan(loan, installments = [], payments = []) {
  const paidCents = installments.reduce((s, i) => s + i.paidCents, 0);
  // Outstanding excludes the origination fee once the loan itself is paid off sense:
  // remaining = scheduled payable - paid against installments.
  const remainingCents = Math.max(0, loan.totalPayableCents - paidCents);
  const next = installments.filter((i) => i.paidCents < i.paymentCents).sort((a, b) => a.seq - b.seq)[0] || null;
  return {
    ...loan,
    paidCents,
    remainingCents,
    paidInstallments: installments.filter((i) => i.paidCents >= i.paymentCents).length,
    nextDue: next ? { seq: next.seq, dueDate: next.dueDate, amountCents: next.paymentCents - next.paidCents } : null,
    installments,
    payments: [...payments].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
  };
}

/* ------------------------------- Memory ------------------------------- */
class MemoryStore {
  constructor() {
    this.users = [];
    this.loans = new Map();
    this.installments = new Map(); // loanId -> []
    this.payments = new Map(); // loanId -> []
    this.auditLog = [];
  }
  async initSeed() {
    if (this.users.length) return;
    const hash = (pw) => bcrypt.hashSync(pw, 10);
    const borrower = { id: newId(), name: 'Amina Otieno', email: 'borrower@example.com', passwordHash: hash('Borrower123!'), role: 'borrower', phone: '+254 700 111 222', employmentType: 'business-owner', monthlyIncomeCents: 185000, createdAt: new Date().toISOString() };
    const daniel = { id: newId(), name: 'Daniel Kamau', email: 'daniel@example.com', passwordHash: hash('Borrower123!'), role: 'borrower', phone: '+254 722 333 444', employmentType: 'salaried', monthlyIncomeCents: 140000, createdAt: new Date().toISOString() };
    const officer = { id: newId(), name: 'Grace Mwangi', email: 'officer@example.com', passwordHash: hash('Officer123!'), role: 'admin', phone: '+254 733 555 666', employmentType: 'salaried', monthlyIncomeCents: 220000, createdAt: new Date().toISOString() };
    this.users.push(borrower, daniel, officer);
    this._seedLoan(borrower, { principalCents: 1200000, annualRatePct: 11.5, termMonths: 24, purpose: 'Stock for retail shop', status: 'active', monthsAgo: 3, paidSeq: 3 });
    this._seedLoan(borrower, { principalCents: 400000, annualRatePct: 12, termMonths: 12, purpose: 'Second-hand freezer for the shop', status: 'pending', monthsAgo: 0, paidSeq: 0 });
    this._seedLoan(daniel, { principalCents: 650000, annualRatePct: 10.5, termMonths: 18, purpose: 'Motorcycle repairs and tools', status: 'active', monthsAgo: 5, paidSeq: 5 });
    this._seedLoan(daniel, { principalCents: 200000, annualRatePct: 12, termMonths: 6, purpose: 'School fees', status: 'rejected', monthsAgo: 1, paidSeq: 0 });
  }
  _seedLoan(user, { principalCents, annualRatePct, termMonths, purpose, status, monthsAgo, paidSeq }) {
    const started = addMonths(new Date(), -monthsAgo);
    const calc = buildSchedule({ principalCents, annualRatePct, termMonths, startDate: started });
    const loan = {
      id: newId(), borrowerId: user.id, borrowerName: user.name, borrowerEmail: user.email,
      principalCents, annualRatePct, termMonths, purpose,
      employmentType: user.employmentType, monthlyIncomeCents: user.monthlyIncomeCents,
      monthlyPaymentCents: calc.monthlyPaymentCents, totalInterestCents: calc.totalInterestCents,
      totalPayableCents: calc.totalPayableCents, feeCents: calc.feeCents,
      status, createdAt: started.toISOString(), decidedAt: status === 'pending' ? null : started.toISOString(),
    };
    const insts = calc.schedule.map((s, idx) => ({
      id: newId(), loanId: loan.id, ...s,
      paidCents: idx < paidSeq ? s.paymentCents : 0,
      status: idx < paidSeq ? 'paid' : 'pending',
      paidAt: idx < paidSeq ? addMonths(started, idx + 1).toISOString() : null,
    }));
    const pays = insts.filter((i) => i.status === 'paid').map((i) => ({
      id: newId(), loanId: loan.id, installmentId: i.id, amountCents: i.paymentCents,
      method: 'bank-transfer', reference: `DEMO-${i.seq}`, recordedBy: user.id, createdAt: i.paidAt,
    }));
    this.loans.set(loan.id, loan);
    this.installments.set(loan.id, insts);
    this.payments.set(loan.id, pays);
  }
  async createUser(u) {
    const user = { id: newId(), createdAt: new Date().toISOString(), ...u };
    this.users.push(user);
    return publicUser(user);
  }
  async findUserByEmail(email) { return this.users.find((u) => u.email === email) || null; }
  async findUserById(id) { return this.users.find((u) => u.id === id) || null; }
  async createLoan(data, calc) {
    const loan = {
      id: newId(), createdAt: new Date().toISOString(), decidedAt: null,
      borrowerId: data.borrowerId, borrowerName: data.borrowerName, borrowerEmail: data.borrowerEmail,
      principalCents: data.principalCents, annualRatePct: data.annualRatePct, termMonths: data.termMonths,
      purpose: data.purpose, employmentType: data.employmentType, monthlyIncomeCents: data.monthlyIncomeCents,
      monthlyPaymentCents: calc.monthlyPaymentCents, totalInterestCents: calc.totalInterestCents,
      totalPayableCents: calc.totalPayableCents, feeCents: calc.feeCents, status: 'pending',
    };
    this.loans.set(loan.id, loan);
    this.installments.set(loan.id, calc.schedule.map((s) => ({ id: newId(), loanId: loan.id, ...s, paidAt: null })));
    this.payments.set(loan.id, []);
    return this.getLoan(loan.id);
  }
  async getLoan(id) {
    const loan = this.loans.get(id);
    if (!loan) return null;
    return enrichLoan({ ...loan }, this.installments.get(id) || [], this.payments.get(id) || []);
  }
  async listLoans({ borrowerId, status, search, limit, offset }) {
    let rows = [...this.loans.values()];
    if (borrowerId) rows = rows.filter((l) => l.borrowerId === borrowerId);
    if (status) rows = rows.filter((l) => l.status === status);
    if (search) {
      const q = search.toLowerCase();
      rows = rows.filter((l) => (l.borrowerName + ' ' + l.borrowerEmail + ' ' + l.purpose + ' ' + l.id).toLowerCase().includes(q));
    }
    rows.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt) || (a.id < b.id ? 1 : -1));
    const total = rows.length;
    const page = rows.slice(offset, offset + limit).map((l) => enrichLoan(l, this.installments.get(l.id) || [], this.payments.get(l.id) || []));
    return { rows: page, total };
  }
  async updateLoanStatus(id, status) {
    const loan = this.loans.get(id);
    if (!loan) return null;
    loan.status = status;
    loan.decidedAt = new Date().toISOString();
    return this.getLoan(id);
  }
  async applyPayment({ loanId, amountCents, method, reference, recordedBy, idempotencyKey }) {
    const pays = this.payments.get(loanId) || [];
    if (idempotencyKey && pays.some((p) => p.idempotencyKey === idempotencyKey)) {
      return { duplicate: true, loan: await this.getLoan(loanId) };
    }
    const insts = this.installments.get(loanId) || [];
    const { plan, unappliedCents } = allocate(insts, amountCents);
    if (unappliedCents > 0) return { overpayCents: unappliedCents, loan: await this.getLoan(loanId) };
    for (const a of plan) {
      const inst = insts.find((i) => i.id === a.installmentId);
      inst.paidCents = a.paidCents;
      inst.status = a.paidCents >= a.paymentCents ? 'paid' : 'pending';
      inst.paidAt = inst.status === 'paid' ? new Date().toISOString() : inst.paidAt;
    }
    const payment = { id: newId(), loanId, installmentId: plan[plan.length - 1]?.installmentId || null, amountCents, method, reference, recordedBy, idempotencyKey, createdAt: new Date().toISOString() };
    pays.push(payment);
    this.payments.set(loanId, pays);
    const loan = this.loans.get(loanId);
    const enriched = await this.getLoan(loanId);
    if (enriched.remainingCents === 0 && loan.status === 'active') loan.status = 'paid';
    return { payment, plan, loan: await this.getLoan(loanId) };
  }
  async summary() {
    const all = [...this.loans.values()].map((l) => enrichLoan(l, this.installments.get(l.id) || [], this.payments.get(l.id) || []));
    return summarize(all, this.payments);
  }
  async audit(entry) { this.auditLog.push({ id: newId(), createdAt: new Date().toISOString(), ...entry }); }
}

function summarize(loans, paymentsMap) {
  const by = (s) => loans.filter((l) => l.status === s).length;
  const disbursed = loans.filter((l) => ['active', 'paid'].includes(l.status)).reduce((s, l) => s + l.principalCents, 0);
  const outstanding = loans.filter((l) => l.status === 'active').reduce((s, l) => s + l.remainingCents, 0);
  let collected = 0;
  if (paymentsMap instanceof Map) for (const arr of paymentsMap.values()) for (const p of arr) collected += p.amountCents;
  return {
    counts: { pending: by('pending'), approved: by('approved'), rejected: by('rejected'), active: by('active'), paid: by('paid'), total: loans.length },
    disbursedCents: disbursed, outstandingCents: outstanding, collectedCents: collected,
  };
}

/* ------------------------------ Postgres ------------------------------ */
const LOAN_COLS = `l.id, l.borrower_id AS "borrowerId", u.name AS "borrowerName", u.email AS "borrowerEmail",
  l.principal_cents AS "principalCents", l.annual_rate_pct::float AS "annualRatePct", l.term_months AS "termMonths",
  l.purpose, l.employment_type AS "employmentType", l.monthly_income_cents AS "monthlyIncomeCents",
  l.monthly_payment_cents AS "monthlyPaymentCents", l.total_interest_cents AS "totalInterestCents",
  l.total_payable_cents AS "totalPayableCents", l.fee_cents AS "feeCents", l.status, l.created_at AS "createdAt", l.decided_at AS "decidedAt"`;

class PostgresStore {
  async createUser(u) {
    const r = await db.query(
      `INSERT INTO users (id,name,email,password_hash,role,phone,employment_type,monthly_income_cents)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id,name,email,role,phone,employment_type,monthly_income_cents,created_at`,
      [newId(), u.name, u.email, u.passwordHash, u.role, u.phone || '', u.employmentType || '', u.monthlyIncomeCents || 0],
    );
    return publicUser(mapUser(r.rows[0]));
  }
  async findUserByEmail(email) {
    const r = await db.query('SELECT * FROM users WHERE email = $1', [email]);
    return r.rows[0] ? mapUserFull(r.rows[0]) : null;
  }
  async findUserById(id) {
    const r = await db.query('SELECT * FROM users WHERE id = $1', [id]);
    return r.rows[0] ? mapUserFull(r.rows[0]) : null;
  }
  async createLoan(data, calc) {
    const loanId = newId();
    await db.withTransaction(async (c) => {
      await c.query(
        `INSERT INTO loans (id,borrower_id,principal_cents,annual_rate_pct,term_months,purpose,employment_type,monthly_income_cents,monthly_payment_cents,total_interest_cents,total_payable_cents,fee_cents,status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'pending')`,
        [loanId, data.borrowerId, data.principalCents, data.annualRatePct, data.termMonths, data.purpose, data.employmentType, data.monthlyIncomeCents, calc.monthlyPaymentCents, calc.totalInterestCents, calc.totalPayableCents, calc.feeCents],
      );
      for (const s of calc.schedule) {
        await c.query(
          `INSERT INTO installments (id,loan_id,seq,due_date,principal_cents,interest_cents,payment_cents,paid_cents,status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,0,'pending')`,
          [newId(), loanId, s.seq, s.dueDate, s.principalCents, s.interestCents, s.paymentCents],
        );
      }
    });
    return this.getLoan(loanId);
  }
  async _installments(loanId, client) {
    const q = client ? (t, p) => client.query(t, p) : db.query;
    const r = await q(`SELECT id, loan_id AS "loanId", seq, due_date AS "dueDate", principal_cents AS "principalCents",
      interest_cents AS "interestCents", payment_cents AS "paymentCents", paid_cents AS "paidCents", status, paid_at AS "paidAt"
      FROM installments WHERE loan_id = $1 ORDER BY seq, id`, [loanId]);
    return r.rows;
  }
  async _payments(loanId) {
    const r = await db.query(`SELECT id, loan_id AS "loanId", installment_id AS "installmentId", amount_cents AS "amountCents",
      method, reference, recorded_by AS "recordedBy", idempotency_key AS "idempotencyKey", created_at AS "createdAt"
      FROM payments WHERE loan_id = $1 ORDER BY created_at DESC, id`, [loanId]);
    return r.rows;
  }
  async getLoan(id) {
    const r = await db.query(`SELECT ${LOAN_COLS} FROM loans l JOIN users u ON u.id = l.borrower_id WHERE l.id = $1`, [id]);
    if (!r.rows[0]) return null;
    return enrichLoan(r.rows[0], await this._installments(id), await this._payments(id));
  }
  async listLoans({ borrowerId, status, search, limit, offset }) {
    const where = [];
    const params = [];
    if (borrowerId) { params.push(borrowerId); where.push(`l.borrower_id = $${params.length}`); }
    if (status) { params.push(status); where.push(`l.status = $${params.length}`); }
    if (search) { params.push(`%${search}%`); where.push(`(u.name ILIKE $${params.length} OR u.email ILIKE $${params.length} OR l.purpose ILIKE $${params.length} OR l.id::text ILIKE $${params.length})`); }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const totalR = await db.query(`SELECT count(*)::int AS n FROM loans l JOIN users u ON u.id = l.borrower_id ${whereSql}`, params);
    params.push(limit, offset);
    const r = await db.query(
      `SELECT ${LOAN_COLS} FROM loans l JOIN users u ON u.id = l.borrower_id ${whereSql}
       ORDER BY l.created_at DESC, l.id DESC LIMIT $${params.length - 1} OFFSET $${params.length}`, params,
    );
    const rows = [];
    for (const loan of r.rows) rows.push(enrichLoan(loan, await this._installments(loan.id), await this._payments(loan.id)));
    return { rows, total: totalR.rows[0].n };
  }
  async updateLoanStatus(id, status) {
    await db.query(`UPDATE loans SET status = $2, decided_at = now() WHERE id = $1`, [id, status]);
    return this.getLoan(id);
  }
  async applyPayment({ loanId, amountCents, method, reference, recordedBy, idempotencyKey }) {
    return db.withTransaction(async (c) => {
      if (idempotencyKey) {
        const dup = await c.query('SELECT id FROM payments WHERE idempotency_key = $1', [idempotencyKey]);
        if (dup.rows[0]) return { duplicate: true };
      }
      const instR = await c.query(`SELECT * FROM installments WHERE loan_id = $1 ORDER BY seq, id FOR UPDATE`, [loanId]);
      const insts = instR.rows.map((r) => ({ id: r.id, seq: r.seq, dueDate: r.due_date, principalCents: r.principal_cents, interestCents: r.interest_cents, paymentCents: r.payment_cents, paidCents: r.paid_cents, status: r.status }));
      const { plan, unappliedCents } = allocate(insts, amountCents);
      if (unappliedCents > 0) return { overpayCents: unappliedCents };
      for (const a of plan) {
        await c.query(`UPDATE installments SET paid_cents = $2, status = $3, paid_at = CASE WHEN $3='paid' THEN now() ELSE paid_at END WHERE id = $1`,
          [a.installmentId, a.paidCents, a.paidCents >= a.paymentCents ? 'paid' : 'pending']);
      }
      const payR = await c.query(
        `INSERT INTO payments (id,loan_id,installment_id,amount_cents,method,reference,recorded_by,idempotency_key)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
        [newId(), loanId, plan[plan.length - 1]?.installmentId || null, amountCents, method, reference || '', recordedBy, idempotencyKey || null],
      );
      const remainingR = await c.query(`SELECT COALESCE(SUM(payment_cents - paid_cents),0)::int AS rem FROM installments WHERE loan_id = $1`, [loanId]);
      if (remainingR.rows[0].rem === 0) await c.query(`UPDATE loans SET status='paid', decided_at=now() WHERE id=$1 AND status='active'`, [loanId]);
      return { payment: payR.rows[0], plan };
    });
  }
  async summary() {
    const countsR = await db.query(`SELECT status, count(*)::int AS n FROM loans GROUP BY status`);
    const counts = { pending: 0, approved: 0, rejected: 0, active: 0, paid: 0, total: 0 };
    for (const r of countsR.rows) { counts[r.status] = r.n; counts.total += r.n; }
    const agg = await db.query(`
      SELECT
        COALESCE(SUM(principal_cents) FILTER (WHERE status IN ('active','paid')),0)::bigint AS disbursed
      FROM loans`);
    const out = await db.query(`
      SELECT COALESCE(SUM(i.payment_cents - i.paid_cents),0)::bigint AS outstanding
      FROM installments i JOIN loans l ON l.id = i.loan_id WHERE l.status = 'active'`);
    const col = await db.query(`SELECT COALESCE(SUM(amount_cents),0)::bigint AS collected FROM payments`);
    return {
      counts,
      disbursedCents: Number(agg.rows[0].disbursed),
      outstandingCents: Number(out.rows[0].outstanding),
      collectedCents: Number(col.rows[0].collected),
    };
  }
  async audit(entry) {
    await db.query(`INSERT INTO audit_logs (id,actor_id,action,entity_type,entity_id,metadata) VALUES ($1,$2,$3,$4,$5,$6::jsonb)`,
      [newId(), entry.actorId || null, entry.action, entry.entityType, entry.entityId || null, JSON.stringify(entry.metadata || {})]);
  }
}

function mapUser(r) {
  return { id: r.id, name: r.name, email: r.email, role: r.role, phone: r.phone, employmentType: r.employment_type, monthlyIncomeCents: r.monthly_income_cents, createdAt: r.created_at };
}
function mapUserFull(r) {
  return { ...mapUser(r), passwordHash: r.password_hash };
}

let singleton = null;
async function createStore() {
  if (singleton) return singleton;
  if (db.isPostgresMode()) singleton = new PostgresStore();
  else { singleton = new MemoryStore(); await singleton.initSeed(); }
  return singleton;
}

module.exports = { createStore, publicUser, allocate, MemoryStore, PostgresStore };
