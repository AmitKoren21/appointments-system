-- First tables: businesses, customers, services and appointments.
-- IF NOT EXISTS: databases created before migrations already have these tables, and keep their data.
-- Later migrations don't need it, because each one runs only once.

-- Businesses: the only users who log in
CREATE TABLE IF NOT EXISTS businesses (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  slug          VARCHAR(30)  NOT NULL UNIQUE,  -- used in the booking link: /book/<slug>
  email         VARCHAR(100) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  created_at    TIMESTAMP DEFAULT NOW()
);

-- Customers: no login, identified by phone number within a business
CREATE TABLE IF NOT EXISTS customers (
  id          SERIAL PRIMARY KEY,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  full_name   VARCHAR(100) NOT NULL,
  phone       VARCHAR(20)  NOT NULL,
  email       VARCHAR(100),
  created_at  TIMESTAMP DEFAULT NOW(),
  UNIQUE (business_id, phone)  -- the same phone can be a customer of several businesses
);

-- Services (haircut, treatment, etc.)
CREATE TABLE IF NOT EXISTS services (
  id               SERIAL PRIMARY KEY,
  business_id      INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name             VARCHAR(100) NOT NULL,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  price            NUMERIC(8,2) NOT NULL CHECK (price >= 0)
);

-- Appointments: each one belongs to one business, one customer and one service
CREATE TABLE IF NOT EXISTS appointments (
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

CREATE INDEX IF NOT EXISTS idx_appointments_business_start ON appointments(business_id, start_time);
