'use strict';
/** One consistent error pattern (Coding Standard §2). */
class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}
class ValidationError extends ApiError {
  constructor(message, details) { super(400, message, details); }
}
class UnauthorizedError extends ApiError {
  constructor(message = 'Sign in required') { super(401, message); }
}
class ForbiddenError extends ApiError {
  constructor(message = 'You do not have access to this record') { super(403, message); }
}
class NotFoundError extends ApiError {
  constructor(message = 'Record not found') { super(404, message); }
}
class ConflictError extends ApiError {
  constructor(message) { super(409, message); }
}
function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}
module.exports = { ApiError, ValidationError, UnauthorizedError, ForbiddenError, NotFoundError, ConflictError, asyncHandler };
