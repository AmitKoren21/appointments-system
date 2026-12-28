-- Breaks of each employee: hours inside the working day in which they can't be booked

-- One table for both kinds of break, because only "when" is different:
--   a weekly break has a weekday (13:00-14:00 every Monday), one row per weekday
--   a one-time break has a date  (10:00-11:30 on 2027-01-05)
-- The first CHECK makes sure every row has exactly one of the two.
-- The table starts empty, so nothing changes for the existing employees and appointments.
CREATE TABLE breaks (
  id          SERIAL PRIMARY KEY,
  employee_id INTEGER  NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  weekday     SMALLINT CHECK (weekday BETWEEN 0 AND 6),  -- 0 = Sunday
  day         DATE,
  start_time  TIME     NOT NULL,
  end_time    TIME     NOT NULL,
  CHECK ((weekday IS NULL) <> (day IS NULL)),
  CHECK (end_time > start_time)
);

CREATE INDEX idx_breaks_employee ON breaks(employee_id);
