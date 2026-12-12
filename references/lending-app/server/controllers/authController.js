'use strict';
const bcrypt = require('bcryptjs');
const { asyncHandler, ValidationError, UnauthorizedError, ConflictError } = require('../utils/errors');
const { requireFields, cleanString, cleanEmail, cleanEmployment, intInRange, LIMITS } = require('../utils/validate');
const { signToken } = require('../middleware/auth');
const { publicUser } = require('../storage/store');

function makeAuthController(store) {
  const register = asyncHandler(async (req, res) => {
    requireFields(req.body, ['name', 'email', 'password']);
    const name = cleanString(req.body.name, 'Full name', { max: 120 });
    const email = cleanEmail(req.body.email);
    const password = String(req.body.password);
    if (password.length < 8) throw new ValidationError('Password must be at least 8 characters.');
    // Role is NEVER taken from the request body: self-registration is
    // always a borrower. Admin accounts come only from the seed script.
    if (await store.findUserByEmail(email)) throw new ConflictError('An account with this email already exists. Sign in instead');
    const monthlyIncomeCents = req.body.monthlyIncomeCents ? intInRange(req.body.monthlyIncomeCents, 'Monthly income (cents)', LIMITS.monthlyIncomeCents) : 0;
    const user = await store.createUser({
      name, email, passwordHash: bcrypt.hashSync(password, 10), role: 'borrower',
      phone: String(req.body.phone || '').trim().slice(0, 40),
      employmentType: req.body.employmentType ? cleanEmployment(req.body.employmentType) : '',
      monthlyIncomeCents,
    });
    res.status(201).json({ token: signToken(user), user });
  });

  const login = asyncHandler(async (req, res) => {
    requireFields(req.body, ['email', 'password']);
    const email = cleanEmail(req.body.email);
    const user = await store.findUserByEmail(email);
    if (!user || !bcrypt.compareSync(String(req.body.password), user.passwordHash)) {
      throw new UnauthorizedError('Email or password is incorrect');
    }
    const pub = publicUser(user);
    res.json({ token: signToken(pub), user: pub });
  });

  const me = asyncHandler(async (req, res) => {
    const user = await store.findUserById(req.user.id);
    if (!user) throw new UnauthorizedError('Account no longer exists');
    res.json({ user: publicUser(user) });
  });

  return { register, login, me };
}
module.exports = { makeAuthController };
