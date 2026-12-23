-- Appointment management system - database schema
-- Every business has its own services, customers and appointments.
DROP TABLE IF EXISTS appointments;
DROP TABLE IF EXISTS services;
DROP TABLE IF EXISTS customers;
DROP TABLE IF EXISTS opening_hours;
DROP TABLE IF EXISTS businesses;

-- Businesses: the only users who log in
CREATE TABLE businesses (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  slug          VARCHAR(30)  NOT NULL UNIQUE,  -- used in the booking link: /book/<slug>
  email         VARCHAR(100) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  created_at    TIMESTAMP DEFAULT NOW()
);

-- Weekly opening hours: one row per open day. A day without a row is closed.
-- A business with no rows at all hasn't set its hours yet, so bookings aren't limited.
CREATE TABLE opening_hours (
  id          SERIAL PRIMARY KEY,
  business_id INTEGER  NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  weekday     SMALLINT NOT NULL CHECK (weekday BETWEEN 0 AND 6),  -- 0 = Sunday
  open_time   TIME     NOT NULL,
  close_time  TIME     NOT NULL,
  UNIQUE (business_id, weekday),
  CHECK (close_time > open_time)
);

-- Customers: no login, identified by phone number within a business
CREATE TABLE customers (
  id          SERIAL PRIMARY KEY,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  full_name   VARCHAR(100) NOT NULL,
  phone       VARCHAR(20)  NOT NULL,
  email       VARCHAR(100),
  created_at  TIMESTAMP DEFAULT NOW(),
  UNIQUE (business_id, phone)  -- the same phone can be a customer of several businesses
);

-- Services (haircut, treatment, etc.)
CREATE TABLE services (
  id               SERIAL PRIMARY KEY,
  business_id      INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name             VARCHAR(100) NOT NULL,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  price            NUMERIC(8,2) NOT NULL CHECK (price >= 0)
);

-- Appointments: each one belongs to one business, one customer and one service
CREATE TABLE appointments (
  id          SERIAL PRIMARY KEY,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  service_id  INTEGER NOT NULL REFERENCES services(id),
  start_time  TIMESTAMP NOT NULL,
  end_time    TIMESTAMP NOT NULL,
  status      VARCHAR(20) NOT NULL DEFAULT 'scheduled'
              CHECK (status IN ('scheduled', 'cancelled')),
  notes       TEXT,
  CHECK (end_time > start_time)
);

CREATE INDEX idx_appointments_business_start ON appointments(business_id, start_time);
