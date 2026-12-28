-- A service can be hidden: it can't be booked any more, but it isn't deleted

-- Past appointments point to their service, so deleting it would damage the history and the reports.
-- The DEFAULT fills the existing rows too, so all the existing services stay active.
ALTER TABLE services ADD COLUMN active BOOLEAN NOT NULL DEFAULT TRUE;
