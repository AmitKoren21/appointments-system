// Business sign up, log in, "who am I", and change password
const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../db');
const { BCRYPT_ROUNDS, createToken, requireAuth } = require('../auth');
const { countLogin, clearFailedLogins, countSignup } = require('../loginLimits');
const {
  MAX_NAME_LENGTH, MAX_EMAIL_LENGTH, isValidEmail, isValidSlug,
} = require('../validation');
const router = express.Router();

const MIN_PASSWORD_LENGTH = 6;

// Answers 429. The standard Retry-After header (in seconds) tells the client when to try again.
function sendTooManyAttempts(res, limit) {
  res.set('Retry-After', String(limit.retryAfter));
  return res.status(limit.status).json({ error: limit.error });
}

// POST /api/auth/signup - create a business account
router.post('/signup', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const slug = String(req.body.slug || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!name || !email || !slug || !password) {
      return res.status(400).json({ error: 'AUTH_FIELDS_REQUIRED' });
    }
    if (name.length > MAX_NAME_LENGTH) return res.status(400).json({ error: 'NAME_TOO_LONG' });
    if (email.length > MAX_EMAIL_LENGTH) return res.status(400).json({ error: 'EMAIL_TOO_LONG' });
    if (!isValidEmail(email)) return res.status(400).json({ error: 'EMAIL_INVALID' });
    if (!isValidSlug(slug)) return res.status(400).json({ error: 'SLUG_INVALID' });
    if (password.length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({ error: 'PASSWORD_TOO_SHORT' });
    }

    const limit = await countSignup(req.ip);
    if (limit.error) return sendTooManyAttempts(res, limit);

    // Store only a hash of the password (bcrypt adds a random salt)
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const result = await pool.query(
      `INSERT INTO businesses (name, slug, email, password_hash)
       VALUES ($1, $2, $3, $4) RETURNING id, name, slug, email`,
      [name, slug, email, passwordHash]
    );
    const business = result.rows[0];
    res.status(201).json({ token: createToken(business.id), business });
  } catch (err) {
    if (err.code === '23505') { // UNIQUE violation
      const field = err.constraint && err.constraint.includes('slug') ? 'SLUG_EXISTS' : 'EMAIL_EXISTS';
      return res.status(409).json({ error: field });
    }
    next(err);
  }
});

// POST /api/auth/login - check email + password and return a token
router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (!email || !password) return res.status(400).json({ error: 'AUTH_FIELDS_REQUIRED' });
    if (email.length > MAX_EMAIL_LENGTH) return res.status(400).json({ error: 'EMAIL_TOO_LONG' });

    // Counted for unknown emails too, so being blocked doesn't reveal which emails exist
    const limit = await countLogin(req.ip, email);
    if (limit.error) return sendTooManyAttempts(res, limit);

    const result = await pool.query(
      'SELECT id, name, slug, email, password_hash FROM businesses WHERE email = $1',
      [email]
    );
    const business = result.rows[0];

    // Same error for "no such email" and "wrong password", so we don't reveal which emails exist
    const ok = business && (await bcrypt.compare(password, business.password_hash));
    if (!ok) return res.status(401).json({ error: 'INVALID_CREDENTIALS' });
    await clearFailedLogins(req.ip, email);

    res.json({
      token: createToken(business.id),
      business: { id: business.id, name: business.name, slug: business.slug, email: business.email },
    });
  } catch (err) { next(err); }
});

// GET /api/auth/me - the logged-in business
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT id, name, slug, email FROM businesses WHERE id = $1',
      [req.businessId]
    );
    if (result.rowCount === 0) return res.status(401).json({ error: 'UNAUTHORIZED' });
    res.json(result.rows[0]);
  } catch (err) { next(err); }
});

// PATCH /api/auth/password - change the password of the logged-in business. The current password is needed too,
// so somebody who finds the business screen open can't take over the account.
router.patch('/password', requireAuth, async (req, res, next) => {
  try {
    const currentPassword = String(req.body.current_password || '');
    const newPassword = String(req.body.new_password || '');
    if (!currentPassword || !newPassword) return res.status(400).json({ error: 'AUTH_FIELDS_REQUIRED' });
    if (newPassword.length < MIN_PASSWORD_LENGTH) return res.status(400).json({ error: 'PASSWORD_TOO_SHORT' });

    const result = await pool.query('SELECT email, password_hash FROM businesses WHERE id = $1', [req.businessId]);
    const business = result.rows[0];
    if (!business) return res.status(401).json({ error: 'UNAUTHORIZED' });

    // The same counters as the login, because it is the same password that is being guessed
    const limit = await countLogin(req.ip, business.email);
    if (limit.error) return sendTooManyAttempts(res, limit);

    // 400 and not 401: the login is still valid, and the client logs out on every 401
    const isCorrect = await bcrypt.compare(currentPassword, business.password_hash);
    if (!isCorrect) return res.status(400).json({ error: 'CURRENT_PASSWORD_WRONG' });
    await clearFailedLogins(req.ip, business.email);

    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    await pool.query('UPDATE businesses SET password_hash = $1 WHERE id = $2', [passwordHash, req.businessId]);
    res.status(204).end();
  } catch (err) { next(err); }
});

module.exports = router;
