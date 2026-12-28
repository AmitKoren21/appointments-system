-- Counters of recent login and sign up attempts, so passwords can't be guessed without limit

-- The columns (their names, types and order) are the ones the rate-limiter-flexible package expects:
-- it reads and writes this table itself, from server/loginLimits.js.
-- The table starts empty and isn't connected to the other tables, so existing data doesn't change.
CREATE TABLE rate_limits (
  key    VARCHAR(255) PRIMARY KEY,   -- what is counted, e.g. "login:<ip>:<email>"
  points INTEGER NOT NULL DEFAULT 0, -- attempts in the current window
  expire BIGINT                      -- when the window ends, in milliseconds since 1970
);
