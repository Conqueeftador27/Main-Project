'use strict';
/**
 * Money and amortisation. All amounts are integer cents so schedules
 * always sum exactly; the final installment absorbs rounding residue.
 */

const FEE_BPS = 100; // 1.00% origination fee, disclosed before submission

function roundCents(n) { return Math.round(n); }

function addMonths(date, months) {
  const d = new Date(date);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, lastDay));
  return d;
}

function monthlyPaymentCents(principalCents, annualRatePct, termMonths) {
  if (principalCents <= 0 || termMonths <= 0) return 0;
  const r = annualRatePct / 100 / 12;
  if (r === 0) return roundCents(principalCents / termMonths);
  return roundCents((principalCents * r) / (1 - Math.pow(1 + r, -termMonths)));
}

/**
 * Build a full amortisation schedule.
 * @returns {{monthlyPaymentCents, feeCents, totalInterestCents, totalPayableCents, schedule}}
 */
function buildSchedule({ principalCents, annualRatePct, termMonths, startDate = new Date() }) {
  const monthlyCents = monthlyPaymentCents(principalCents, annualRatePct, termMonths);
  const feeCents = roundCents((principalCents * FEE_BPS) / 10000);
  const r = annualRatePct / 100 / 12;
  const schedule = [];
  let balance = principalCents;
  let totalInterestCents = 0;
  for (let seq = 1; seq <= termMonths; seq += 1) {
    const interestCents = roundCents(balance * r);
    let principalPart;
    let paymentCents;
    if (seq === termMonths) {
      principalPart = balance;
      paymentCents = principalPart + interestCents;
    } else {
      paymentCents = monthlyCents;
      principalPart = paymentCents - interestCents;
      if (principalPart <= 0) principalPart = 0;
    }
    balance -= principalPart;
    totalInterestCents += interestCents;
    schedule.push({
      seq,
      dueDate: addMonths(startDate, seq).toISOString(),
      principalCents: principalPart,
      interestCents,
      paymentCents,
      paidCents: 0,
      status: 'pending',
    });
  }
  return {
    monthlyPaymentCents: monthlyCents,
    feeCents,
    totalInterestCents,
    totalPayableCents: principalCents + totalInterestCents,
    schedule,
  };
}

/** Loan status vocabulary and the only permitted transitions. */
const LOAN_STATUSES = ['pending', 'approved', 'rejected', 'active', 'paid'];
const TRANSITIONS = {
  pending: ['approved', 'rejected'],
  approved: ['active', 'rejected'],
  active: ['paid'], // 'paid' via the payment path; direct set is also allowed for write-off closure
  rejected: [],
  paid: [],
};
function canTransition(from, to) {
  return Boolean(TRANSITIONS[from] && TRANSITIONS[from].includes(to));
}

module.exports = { FEE_BPS, addMonths, monthlyPaymentCents, buildSchedule, LOAN_STATUSES, TRANSITIONS, canTransition };
