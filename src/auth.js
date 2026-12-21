// Login tokens (JWT) and the middleware that protects the business routes
const jwt = require('jsonwebtoken');

// Cost of the bcrypt password hash (2^10 rounds): slow enough to resist guessing, fast enough to log in
const BCRYPT_ROUNDS = 10;

const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-secret-change-me';
if (!process.env.JWT_SECRET) {
  console.warn('Warning: JWT_SECRET is not set in .env, using an insecure default');
}

// A signed token that says "this request comes from business <id>", valid for 7 days
function createToken(businessId) {
  return jwt.sign({ businessId }, JWT_SECRET, { expiresIn: '7d' });
}

// Runs before every protected route. Reads "Authorization: Bearer <token>",
// checks the signature, and puts the business id on req.businessId.
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'UNAUTHORIZED' });

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.businessId = payload.businessId;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'UNAUTHORIZED' });
  }
}

module.exports = { BCRYPT_ROUNDS, createToken, requireAuth };
