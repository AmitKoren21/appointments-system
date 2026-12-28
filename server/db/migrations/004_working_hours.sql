-- Working hours and days off of each employee

-- Weekly working hours, in the same shape as opening_hours: one row per working day.
-- A day without a row is a day the employee doesn't work. An employee with no rows at all has no
-- hours of their own and works in all the opening hours of the business. That is also the state of
-- every existing employee after this migration, so nothing changes for them.
CREATE TABLE working_hours (
  id          SERIAL PRIMARY KEY,
  employee_id INTEGER  NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  weekday     SMALLINT NOT NULL CHECK (weekday BETWEEN 0 AND 6),  -- 0 = Sunday
  open_time   TIME     NOT NULL,
  close_time  TIME     NOT NULL,
  UNIQUE (employee_id, weekday),
  CHECK (close_time > open_time)
);

-- Specific dates on which the employee doesn't work (vacation, sick day), one row per date
CREATE TABLE days_off (
  id          SERIAL PRIMARY KEY,
  employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  day         DATE    NOT NULL,
  UNIQUE (employee_id, day)
);
