'use strict';
const { ValidationError } = require('./errors');

const LIMITS = {
  principalCents: { min: 10000, max: 10000000 }, // $100.00 – $100,000.00
  annualRatePct: { min: 0, max: 36 },
  termMonths: { min: 1, max: 60 },
  monthlyIncomeCents: { min: 1, max: 100000000 },
};

function requireFields(body, fields) {
  const missing = fields.filter((f) => body[f] === undefined || body[f] === null || body[f] === '');
  if (missing.length) throw new ValidationError(`Missing required field(s): ${missing.join(', ')}`, { fields: missing });
}

function intInRange(value, name, { min, max }) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new ValidationError(`${name} must be a whole number between ${min} and ${max}.`);
  }
  return n;
}
function numberInRange(value, name, { min, max }) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max) {
    throw new ValidationError(`${name} must be between ${min} and ${max}.`);
  }
  return Math.round(n * 100) / 100;
}
function cleanString(value, name, { max = 200 } = {}) {
  const s = String(value ?? '').trim();
  if (!s) throw new ValidationError(`${name} is required.`);
  if (s.length > max) throw new ValidationError(`${name} must be at most ${max} characters.`);
  return s;
}
const EMPLOYMENT_TYPES = ['salaried', 'self-employed', 'business-owner', 'contract'];
function cleanEmployment(value) {
  const v = cleanString(value, 'Employment type');
  if (!EMPLOYMENT_TYPES.includes(v)) {
    throw new ValidationError(`Employment type must be one of: ${EMPLOYMENT_TYPES.join(', ')}.`);
  }
  return v;
}
function cleanEmail(value) {
  const s = cleanString(value, 'Email', { max: 254 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw new ValidationError('Enter a valid email address.');
  return s;
}
/** Server-side paging params (Coding Standard §4). */
function paging(queryObj) {
  let limit = Number.parseInt(queryObj.limit ?? '20', 10);
  let offset = Number.parseInt(queryObj.offset ?? '0', 10);
  if (!Number.isFinite(limit)) limit = 20;
  if (!Number.isFinite(offset)) offset = 0;
  limit = Math.min(Math.max(limit, 1), 100);
  offset = Math.max(offset, 0);
  return { limit, offset };
}
module.exports = { LIMITS, requireFields, intInRange, numberInRange, cleanString, cleanEmail, cleanEmployment, EMPLOYMENT_TYPES, paging };
