'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildSchedule, monthlyPaymentCents, canTransition, LOAN_STATUSES } = require('../utils/amortization');
const { allocate } = require('../storage/store');

test('schedule principal sums exactly to the loan amount', () => {
  const calc = buildSchedule({ principalCents: 1200000, annualRatePct: 11.5, termMonths: 24 });
  assert.equal(calc.schedule.reduce((s, i) => s + i.principalCents, 0), 1200000);
  assert.equal(calc.schedule.length, 24);
  assert.equal(calc.totalPayableCents, 1200000 + calc.totalInterestCents);
  assert.equal(calc.feeCents, 12000); // 1% of $12,000
});

test('zero-rate loan splits evenly with final adjustment', () => {
  const calc = buildSchedule({ principalCents: 100001, annualRatePct: 0, termMonths: 3 });
  assert.equal(calc.schedule.reduce((s, i) => s + i.paymentCents, 0), 100001);
  assert.equal(calc.totalInterestCents, 0);
});

test('monthly payment matches closed-form amortisation', () => {
  // $10,000 at 12% over 12 months -> $888.49
  assert.equal(monthlyPaymentCents(1000000, 12, 12), 88849);
});

test('status transitions: no auto-approval path exists', () => {
  assert.equal(canTransition('pending', 'approved'), true);
  assert.equal(canTransition('pending', 'rejected'), true);
  assert.equal(canTransition('pending', 'active'), false);
  assert.equal(canTransition('pending', 'paid'), false);
  assert.equal(canTransition('approved', 'active'), true);
  assert.equal(canTransition('rejected', 'approved'), false);
  assert.equal(canTransition('paid', 'active'), false);
  assert.ok(LOAN_STATUSES.includes('pending'));
});

test('payment allocation goes earliest installment first', () => {
  const insts = [
    { id: 'a', seq: 1, paymentCents: 1000, paidCents: 0 },
    { id: 'b', seq: 2, paymentCents: 1000, paidCents: 250 },
  ];
  const { plan, unappliedCents } = allocate(insts, 1300);
  assert.equal(plan.length, 2);
  assert.equal(plan[0].deltaCents, 1000);
  assert.equal(plan[1].deltaCents, 300);
  assert.equal(unappliedCents, 0);
  const over = allocate(insts, 99999);
  assert.ok(over.unappliedCents > 0);
});
