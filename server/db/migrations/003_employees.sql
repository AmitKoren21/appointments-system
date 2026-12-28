-- Employees: each one has their own calendar, and gives some of the services of the business

-- An employee who left is marked active = false and never deleted, so past appointments stay intact
CREATE TABLE employees (
  id          SERIAL PRIMARY KEY,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  full_name   VARCHAR(100) NOT NULL,
  active      BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE INDEX idx_employees_business ON employees(business_id);

-- Which employee gives which service (many to many)
CREATE TABLE employee_services (
  employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  service_id  INTEGER NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  PRIMARY KEY (employee_id, service_id)
);

-- Existing businesses: until now the whole business shared one calendar. That calendar becomes a first
-- employee, named after the business, who gives all of its services. The owner can change the name.
INSERT INTO employees (business_id, full_name)
SELECT id, name FROM businesses;

INSERT INTO employee_services (employee_id, service_id)
SELECT e.id, s.id FROM employees e JOIN services s ON s.business_id = e.business_id;

-- Every appointment belongs to an employee. The column starts empty, is filled for the existing
-- appointments, and only then becomes required.
ALTER TABLE appointments ADD COLUMN employee_id INTEGER REFERENCES employees(id);

UPDATE appointments a SET employee_id = e.id
FROM employees e WHERE e.business_id = a.business_id;

ALTER TABLE appointments ALTER COLUMN employee_id SET NOT NULL;

-- For the overlap check, which now looks only at one employee's appointments
CREATE INDEX idx_appointments_employee_start ON appointments(employee_id, start_time);
