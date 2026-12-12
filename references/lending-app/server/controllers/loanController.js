'use strict';
const { asyncHandler } = require('../utils/errors');
const loanService = require('../services/loanService');

function makeLoanController(store) {
  const preview = asyncHandler(async (req, res) => {
    res.json(loanService.preview(req.body));
  });

  const create = asyncHandler(async (req, res) => {
    const borrowerRecord = await store.findUserById(req.user.id);
    const loan = await loanService.createApplication(store, req.user, borrowerRecord, req.body);
    res.status(201).json({ loan });
  });

  const mine = asyncHandler(async (req, res) => {
    res.json(await loanService.listMine(store, req.user, req.query));
  });

  const adminList = asyncHandler(async (req, res) => {
    res.json(await loanService.listAdmin(store, req.query));
  });

  const getOne = asyncHandler(async (req, res) => {
    res.json({ loan: await loanService.getLoanForUser(store, req.user, req.params.id) });
  });

  const transition = asyncHandler(async (req, res) => {
    const loan = await loanService.transition(store, req.user, req.params.id, String(req.body.status || ''));
    res.json({ loan });
  });

  const pay = asyncHandler(async (req, res) => {
    const result = await loanService.recordPayment(store, req.user, req.params.id, req.body);
    res.status(result.duplicate ? 200 : 201).json(result);
  });

  const summary = asyncHandler(async (req, res) => {
    res.json(await store.summary());
  });

  return { preview, create, mine, adminList, getOne, transition, pay, summary };
}
module.exports = { makeLoanController };
