'use strict';
const { ApiError } = require('../utils/errors');

/** Central error middleware. Never leak stack traces or personal data. */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const isApi = err instanceof ApiError;
  const status = isApi ? err.status : 500;
  if (!isApi) console.error('[error]', req.method, req.path, err.message, err.stack); // server log only
  res.status(status).json({
    error: isApi ? err.message : 'Something went wrong on our side. Try again',
    ...(err.details ? { details: err.details } : {}),
  });
}
function notFound(req, res) {
  res.status(404).json({ error: `No route for ${req.method} ${req.path}` });
}
module.exports = { errorHandler, notFound };
