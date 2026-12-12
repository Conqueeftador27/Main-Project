'use strict';
const jwt = require('jsonwebtoken');
const { UnauthorizedError, ForbiddenError } = require('../utils/errors');

function jwtSecret() {
  if (!process.env.JWT_SECRET) {
    if (process.env.NODE_ENV === 'production') throw new Error('JWT_SECRET must be set in production');
    return 'dev-only-secret-change-me';
  }
  return process.env.JWT_SECRET;
}
function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role, email: user.email }, jwtSecret(), { expiresIn: process.env.JWT_EXPIRES_IN || '12h' });
}
function verifyToken(token) {
  return jwt.verify(token, jwtSecret());
}

/**
 * Named permissions mapped from roles (Coding Standard §10) — routes check
 * permissions, not role lists. A role field from the request body is never
 * trusted: the role in the token comes only from the stored user record.
 */
const PERMISSIONS = {
  borrower: ['loans:apply', 'loans:view-own', 'payments:create-own'],
  admin: ['loans:apply', 'loans:view-own', 'payments:create-own', 'loans:review', 'loans:pay-any', 'portfolio:view'],
};
function hasPermission(user, perm) {
  return Boolean(user && PERMISSIONS[user.role] && PERMISSIONS[user.role].includes(perm));
}

function requireAuth(req, res, next) {
  const header = req.get('Authorization') || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return next(new UnauthorizedError('Sign in required'));
  try {
    const payload = verifyToken(token);
    req.user = { id: payload.sub, role: payload.role, email: payload.email };
    next();
  } catch {
    next(new UnauthorizedError('Session expired. Sign in again'));
  }
}
function requirePermission(perm) {
  return (req, res, next) => {
    if (!hasPermission(req.user, perm)) return next(new ForbiddenError(`This action needs the ${perm} permission`));
    next();
  };
}
module.exports = { signToken, verifyToken, requireAuth, requirePermission, hasPermission, PERMISSIONS };
