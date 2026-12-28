// Entry point on Vercel: the same Express app as on the laptop, with the settings only Vercel needs.
// Vercel runs every file in the folder api/ as a function; vercel.json sends all the /api/... requests here.
const { attachDatabasePool } = require('@vercel/functions');

// Without a secret of our own, server/auth.js would use the default one that is written in the code, and
// whoever reads the code could sign a login token for any business. So the public site refuses to run.
if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET is missing: add it in the Environment Variables of the Vercel project');
}

const app = require('../server/app');
const pool = require('../server/db');

// Every request arrives through Vercel's proxy, which writes the visitor's address in the X-Forwarded-For
// header and deletes whatever the visitor wrote there. This makes req.ip read it (the login limit counts by it).
// Only here: on the laptop a visitor could write any address in that header and avoid the limit.
app.set('trust proxy', 1);

// Vercel freezes the server between requests. This closes the unused database connections first, so they
// don't stay open for nothing and aren't found broken when the server wakes up.
attachDatabasePool(pool);

module.exports = app;
