// Limits login and sign up attempts, so nobody can keep guessing passwords
const { RateLimiterPostgres } = require('rate-limiter-flexible');
const pool = require('./db');

const WINDOW_SECONDS = 15 * 60;
const MAX_FAILED_LOGINS = 5;      // per email from one address: someone guessing one business's password
const MAX_FAILED_LOGINS_IP = 20;  // per address, for all emails: someone trying a common password on many businesses
const MAX_SIGNUPS_IP = 10;        // per address

// One counter type. The counters are in the database and not in the server's memory, because on Vercel
// every request may run in another copy of the server, and each copy has its own memory.
function createLimiter(keyPrefix, points) {
  return new RateLimiterPostgres({
    storeClient: pool,
    tableName: 'rate_limits',
    tableCreated: true, // by migration 007
    clearExpiredByTimeout: false, // a timer may never run on Vercel; clearFailedLogins() deletes old rows
    keyPrefix,
    points,
    duration: WINDOW_SECONDS,
  });
}

const emailLimiter = createLimiter('login', MAX_FAILED_LOGINS);
const ipLimiter = createLimiter('login_ip', MAX_FAILED_LOGINS_IP);
const signupLimiter = createLimiter('signup_ip', MAX_SIGNUPS_IP);

const loginKey = (ip, email) => `${ip}:${email}`;

// Counts one attempt. Returns {} if it is allowed, or the error with the seconds until the window ends.
async function countAttempt(limiter, key) {
  try {
    await limiter.consume(key);
    return {};
  } catch (err) {
    if (err instanceof Error) throw err; // a real failure, e.g. no connection to the database
    // Not an Error: the package reports "over the limit" by rejecting with the state of the counter
    return { error: 'TOO_MANY_ATTEMPTS', status: 429, retryAfter: Math.ceil(err.msBeforeNext / 1000) };
  }
}

// Login limit algorithm (fixed window counter)
// Idea: count the attempts in windows of 15 minutes, and refuse when a counter passes its limit.
// Steps: 1. add 1 to the counter of this address + email. Over 5: refuse
//        2. add 1 to the counter of this address. Over 20: refuse
//        3. the route checks the password. If it is correct, clearFailedLogins() cancels the count,
//           so in practice only failures are counted
//   A window starts at the first attempt. Attempts while blocked don't make it longer.
// Counting comes before the password check: many requests sent at the same moment would otherwise all
//   read "0 failures" and pass. Each count is one SQL command (INSERT ... ON CONFLICT DO UPDATE), so
//   PostgreSQL never loses one.
// Changing the password checks the current one with the same counters, so somebody at an open business screen
//   can't guess it there without limit, or get 5 more guesses after 5 on the login screen.
// The address is part of the email's counter on purpose: a stranger who fails on somebody's email
//   blocks only their own address, and the business owner can still log in.
// Complexity: O(log n) where n = number of rows in rate_limits (a search in the primary key index).
async function countLogin(ip, email) {
  const result = await countAttempt(emailLimiter, loginKey(ip, email));
  if (result.error) return result;
  return countAttempt(ipLimiter, ip);
}

// After a correct password: forget the failures of this email, take back the attempt that was counted for
// the address, and delete the counters of everyone whose window is over
async function clearFailedLogins(ip, email) {
  await emailLimiter.delete(loginKey(ip, email));
  await ipLimiter.reward(ip);
  await emailLimiter.clearExpired(Date.now()); // all the limiters share one table
}

// Counts a sign up from this address, so nobody can fill the system with accounts
function countSignup(ip) {
  return countAttempt(signupLimiter, ip);
}

module.exports = { countLogin, clearFailedLogins, countSignup };
