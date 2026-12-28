-- The price of each appointment, saved when it is booked

-- Until now the price was read from the service, so editing a service would have changed the price of
-- appointments that were already booked. The length doesn't need a column: end_time is already saved.
-- The column starts empty, is filled with the current price of the service for the existing appointments,
-- and only then becomes required.
ALTER TABLE appointments ADD COLUMN price NUMERIC(8,2) CHECK (price >= 0);

UPDATE appointments a SET price = s.price
FROM services s WHERE s.id = a.service_id;

ALTER TABLE appointments ALTER COLUMN price SET NOT NULL;

-- For the appointment history of a customer
CREATE INDEX idx_appointments_customer_start ON appointments(customer_id, start_time);
