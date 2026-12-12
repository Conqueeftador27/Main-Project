'use strict';
const { buildSchedule, canTransition, LOAN_STATUSES } = require('../utils/amortization');
const { ValidationError, NotFoundError, ForbiddenError, ConflictError } = require('../utils/errors');
const { LIMITS, intInRange, numberInRange, cleanString, cleanEmployment, paging } = require('../utils/validate');

const PAYMENT_METHODS = ['bank-transfer', 'mobile-money', 'cash-recorded', 'card'];

function parseCalcInput(body) {
  return {
    principalCents: intInRange(body.principalCents, 'Loan amount (cents)', LIMITS.principalCents),
    annualRatePct: numberInRange(body.annualRatePct, 'Annual interest rate (%)', LIMITS.annualRatePct),
    termMonths: intInRange(body.termMonths, 'Term in months', LIMITS.termMonths),
  };
}

function preview(body) {
  const input = parseCalcInput(body);
  const calc = buildSchedule(input);
  return { ...input, ...calc, schedule: calc.schedule.slice(0, 3).concat(calc.schedule.length > 3 ? [{ truncated: true, remaining: calc.schedule.length - 3 }] : []) };
}

async function createApplication(store, user, borrowerRecord, body) {
  const input = parseCalcInput(body);
  // Status is always 'pending' server-side — never auto-approve, never
  // trust a status/role sent by the client (Permissions Standard §8).
  const monthlyIncomeCents = intInRange(body.monthlyIncomeCents ?? borrowerRecord.monthlyIncomeCents, 'Monthly income (cents)', LIMITS.monthlyIncomeCents);
  const employmentType = cleanEmployment(body.employmentType ?? borrowerRecord.employmentType);
  const purpose = cleanString(body.purpose, 'Loan purpose', { max: 280 });
  const calc = buildSchedule(input);
  const loan = await store.createLoan(
    { borrowerId: user.id, borrowerName: borrowerRecord.name, borrowerEmail: borrowerRecord.email, ...input, purpose, employmentType, monthlyIncomeCents },
    calc,
  );
  await store.audit({ actorId: user.id, action: 'loan.created', entityType: 'loan', entityId: loan.id, metadata: { principalCents: input.principalCents, termMonths: input.termMonths, status: 'pending' } });
  return loan;
}

async function getLoanForUser(store, user, id) {
  const loan = await store.getLoan(id);
  if (!loan) throw new NotFoundError('Loan not found');
  if (user.role !== 'admin' && loan.borrowerId !== user.id) throw new ForbiddenError('Borrowers can only see their own loans');
  return loan;
}

async function listMine(store, user, queryObj) {
  const { limit, offset } = paging(queryObj);
  return store.listLoans({ borrowerId: user.id, status: queryObj.status || null, limit, offset });
}

async function listAdmin(store, queryObj) {
  const { limit, offset } = paging(queryObj);
  const status = queryObj.status && LOAN_STATUSES.includes(queryObj.status) ? queryObj.status : null;
  return store.listLoans({ borrowerId: null, status, search: (queryObj.search || '').trim() || null, limit, offset });
}

async function transition(store, actor, loanId, nextStatus) {
  const loan = await store.getLoan(loanId);
  if (!loan) throw new NotFoundError('Loan not found');
  if (!LOAN_STATUSES.includes(nextStatus)) throw new ValidationError(`Status must be one of: ${LOAN_STATUSES.join(', ')}`);
  if (nextStatus === loan.status) throw new ConflictError(`Loan is already ${nextStatus}`);
  if (!canTransition(loan.status, nextStatus)) {
    throw new ConflictError(`Cannot move a ${loan.status} loan to ${nextStatus}. Permitted: ${(require('../utils/amortization').TRANSITIONS[loan.status] || []).join(', ') || 'none'}`);
  }
  const updated = await store.updateLoanStatus(loanId, nextStatus);
  await store.audit({ actorId: actor.id, action: `loan.${nextStatus}`, entityType: 'loan', entityId: loanId, metadata: { from: loan.status, to: nextStatus } });
  return updated;
}

async function recordPayment(store, actor, loanId, body) {
  const loan = await getLoanForUser(store, actor, loanId);
  if (loan.status !== 'active') throw new ConflictError(`Payments can only be recorded on an active loan (this loan is ${loan.status})`);
  const amountCents = intInRange(body.amountCents, 'Payment amount (cents)', { min: 1, max: 100000000 });
  const method = cleanString(body.method || 'bank-transfer', 'Payment method', { max: 40 });
  if (!PAYMENT_METHODS.includes(method)) throw new ValidationError(`Payment method must be one of: ${PAYMENT_METHODS.join(', ')}`);
  const reference = String(body.reference || '').trim().slice(0, 120);
  const result = await store.applyPayment({ loanId, amountCents, method, reference, recordedBy: actor.id, idempotencyKey: body.idempotencyKey || null });
  if (result.overpayCents) {
    throw new ValidationError(`Payment exceeds the amount still owed by ${result.overpayCents} cents. Reduce the payment to at most the remaining balance.`);
  }
  if (result.duplicate) return { duplicate: true, loan: await store.getLoan(loanId) };
  await store.audit({ actorId: actor.id, action: 'payment.recorded', entityType: 'loan', entityId: loanId, metadata: { amountCents, method, reference, byRole: actor.role } });
  return { duplicate: false, payment: result.payment, loan: await store.getLoan(loanId) };
}

module.exports = { preview, createApplication, getLoanForUser, listMine, listAdmin, transition, recordPayment, PAYMENT_METHODS };
