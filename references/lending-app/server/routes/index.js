'use strict';
/** Route definitions — thin, delegating to controllers (Coding Standard §1). */
const express = require('express');
const rateLimit = require('express-rate-limit');
const { makeAuthController } = require('../controllers/authController');
const { makeLoanController } = require('../controllers/loanController');
const { requireAuth, requirePermission } = require('../middleware/auth');
const { asyncHandler } = require('../utils/errors');
const db = require('../config/db');

function buildRouter(store) {
  const router = express.Router();
  const auth = makeAuthController(store);
  const loans = makeLoanController(store);

  const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many sign-in attempts. Wait a few minutes and try again' } });
  const apiLimiter = rateLimit({ windowMs: 60 * 1000, max: 300, standardHeaders: true, legacyHeaders: false });

  router.get('/health', asyncHandler(async (req, res) => {
    const status = await db.ping();
    res.json({ ok: status.ok, mode: status.mode, time: new Date().toISOString() });
  }));

  router.post('/auth/register', authLimiter, auth.register);
  router.post('/auth/login', authLimiter, auth.login);
  router.get('/auth/me', requireAuth, auth.me);

  router.post('/calculator/preview', apiLimiter, loans.preview);

  router.post('/loans', requireAuth, requirePermission('loans:apply'), loans.create);
  router.get('/loans/mine', requireAuth, requirePermission('loans:view-own'), loans.mine);
  router.get('/loans/:id', requireAuth, requirePermission('loans:view-own'), loans.getOne);
  router.post('/loans/:id/payments', requireAuth, requirePermission('payments:create-own'), loans.pay);

  router.get('/admin/loans', requireAuth, requirePermission('loans:review'), loans.adminList);
  router.patch('/admin/loans/:id/status', requireAuth, requirePermission('loans:review'), loans.transition);
  router.post('/admin/loans/:id/payments', requireAuth, requirePermission('loans:pay-any'), loans.pay);
  router.get('/admin/summary', requireAuth, requirePermission('portfolio:view'), loans.summary);

  return router;
}
module.exports = { buildRouter };
