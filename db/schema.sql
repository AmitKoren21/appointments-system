-- Appointment management system - database schema
DROP TABLE IF EXISTS appointments;
DROP TABLE IF EXISTS services;
DROP TABLE IF EXISTS customers;

-- Customers
CREATE TABLE customers (
  id         SERIAL PRIMARY KEY,
  full_name  VARCHAR(100) NOT NULL,
  phone      VARCHAR(20)  NOT NULL UNIQUE,
  email      VARCHAR(100),
  created_at TIMESTAMP DEFAULT NOW()
);

-- Services (haircut, color, etc.)
CREATE TABLE services (
  id               SERIAL PRIMARY KEY,
  name             VARCHAR(100) NOT NULL,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  price            NUMERIC(8,2) NOT NULL CHECK (price >= 0)
);

-- Appointments: each one belongs to one customer and one service
CREATE TABLE appointments (
  id          SERIAL PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  service_id  INTEGER NOT NULL REFERENCES services(id),
  start_time  TIMESTAMP NOT NULL,
  end_time    TIMESTAMP NOT NULL,
  status      VARCHAR(20) NOT NULL DEFAULT 'scheduled'
              CHECK (status IN ('scheduled', 'cancelled')),
  notes       TEXT,
  CHECK (end_time > start_time)
);

CREATE INDEX idx_appointments_start ON appointments(start_time);

-- Sample data
INSERT INTO services (name, duration_minutes, price) VALUES
  ('תספורת נשים', 45, 120),
  ('תספורת גברים', 30, 70),
  ('צבע', 90, 250),
  ('פן', 30, 80);

INSERT INTO customers (full_name, phone, email) VALUES
  ('דנה כהן', '050-1234567', 'dana@example.com'),
  ('יוסי לוי', '052-7654321', NULL);
