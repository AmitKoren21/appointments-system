-- Weekly opening hours per business.
-- IF NOT EXISTS: some databases got this table before migrations were added.

-- Weekly opening hours: one row per open day. A day without a row is closed.
-- A business with no rows at all hasn't set its hours yet, so bookings aren't limited.
CREATE TABLE IF NOT EXISTS opening_hours (
  id          SERIAL PRIMARY KEY,
  business_id INTEGER  NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  weekday     SMALLINT NOT NULL CHECK (weekday BETWEEN 0 AND 6),  -- 0 = Sunday
  open_time   TIME     NOT NULL,
  close_time  TIME     NOT NULL,
  UNIQUE (business_id, weekday),
  CHECK (close_time > open_time)
);
