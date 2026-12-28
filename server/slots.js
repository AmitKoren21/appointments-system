// Free-slot search: the times at which a service can be booked on a date, for each employee who gives it
const pool = require('./db');
const { getLengthAndPrice } = require('./booking');
const { getBreaksOnDate } = require('./breaks');
const { nowDateTime, toMinutes, toTime, getWeekday } = require('./dateTime');
const { getOpeningHours } = require('./openingHours');
const { getWorkingHours } = require('./workingHours');

const ROUND_MINUTES = 15; // the first time in a gap is rounded up to :00, :15, :30 or :45
const MINUTES_PER_DAY = 24 * 60;

// Free-slot algorithm (all times are minutes since midnight)
// Idea: an employee is busy during appointments and breaks. Instead of testing every possible time against
//   every busy time, find the gaps between them, and offer times only inside gaps that are long enough
//   for the service.
// Steps, for each employee who gives the service:
//   1. findWorkRange(): when the employee works on this date. Not working = no slots
//   2. getBusyTimes(): their scheduled appointments and their breaks on this date, sorted by start time
//   3. findGaps(): one pass over the busy times finds the free gaps before, between and after them
//   4. findSlotsInGap(): in each gap, start times one service length apart (09:00, 10:00, 11:00 for a
//      60-minute service), while the service still ends inside the gap
// Complexity per employee: O(n log n + k), where n = appointments and breaks of the employee on that date
//   and k = slots returned. O(n log n) is the sort; finding the gaps and the slots after it is O(n + k).
//   The naive way, every possible time against every busy time, is O(m * n), m = times in a day.

// Step 3. The free gaps between range.start and range.end.
// busyTimes: [{ start, end }] sorted by start. freeFrom = the end of the busy time so far.
function findGaps(range, busyTimes) {
  const gaps = [];
  let freeFrom = range.start;
  for (const busy of busyTimes) {
    if (busy.start >= range.end) break; // sorted, so the rest are also after the working day
    if (busy.start > freeFrom) gaps.push({ start: freeFrom, end: busy.start });
    freeFrom = Math.max(freeFrom, busy.end); // max: a break inside an appointment can't move it back
  }
  if (freeFrom < range.end) gaps.push({ start: freeFrom, end: range.end });
  return gaps;
}

// Step 4. The start times inside one gap. The first one is the gap start rounded up to a quarter of an
// hour (09:20 -> 09:30). Each next one is when the previous one would end, so customers who take them all
// leave no holes. The last one is the last that lets the service end by the end of the gap.
function findSlotsInGap(gap, duration) {
  const slots = [];
  const firstSlot = Math.ceil(gap.start / ROUND_MINUTES) * ROUND_MINUTES;
  for (let start = firstSlot; start + duration <= gap.end; start += duration) {
    slots.push(start);
  }
  return slots;
}

// The hours of one weekday in a weekly list, as { start, end }, or null if that day is closed.
// An empty list means the hours were never set, so the whole day is open (the same rule as fitsWeek()).
function getDayRange(week, weekday) {
  if (week.length === 0) return { start: 0, end: MINUTES_PER_DAY };
  const day = week.find((d) => d.weekday === weekday);
  return day ? { start: toMinutes(day.open_time), end: toMinutes(day.close_time) } : null;
}

// Step 1. The time that is inside both the opening hours and the hours of the employee, and not before
// earliestStart (the current time, when the date is today). Returns null if nothing is left.
function findWorkRange(openingHours, workingHours, weekday, earliestStart) {
  const business = getDayRange(openingHours, weekday);
  const employee = getDayRange(workingHours, weekday);
  if (!business || !employee) return null;
  const start = Math.max(business.start, employee.start, earliestStart);
  const end = Math.min(business.end, employee.end);
  return start < end ? { start, end } : null;
}

// The first minute of the date that hasn't passed: 0 on a future date, now on today, and the end of the
// day on a past date (so nothing is left to offer)
function getEarliestStart(date) {
  const [today, time] = nowDateTime().split(' ');
  if (date > today) return 0;
  return date === today ? toMinutes(time) : MINUTES_PER_DAY;
}

// The active employees who give the service, each with is_day_off for this date
async function getServiceEmployees(businessId, serviceId, date) {
  const result = await pool.query(
    `SELECT e.id, e.full_name,
            EXISTS (SELECT 1 FROM days_off d WHERE d.employee_id = e.id AND d.day = $3) AS is_day_off
     FROM employees e
     JOIN employee_services es ON es.employee_id = e.id
     WHERE e.business_id = $1 AND es.service_id = $2 AND e.active
     ORDER BY e.full_name, e.id`,
    [businessId, serviceId, date]
  );
  return result.rows;
}

// "2027-01-05 10:00:00" -> 600. A time on another date is cut to the start or the end of this date,
// for an appointment that passes midnight.
function toMinutesOnDate(dateTime, date) {
  const [day, time] = dateTime.split(' ');
  if (day < date) return 0;
  return day > date ? MINUTES_PER_DAY : toMinutes(time);
}

// The scheduled appointments of these employees on the date, as [{ employeeId, start, end }].
// One query for all the employees.
// A service lasts a day at most, so an appointment that is still going on this date started no more
// than a day before it. This lower limit lets the index skip all the older appointments.
// ignoredId: an appointment that is being changed, so its own time counts as free. null = none.
async function getAppointments(employeeIds, date, ignoredId) {
  const result = await pool.query(
    `SELECT employee_id, start_time, end_time FROM appointments
     WHERE employee_id = ANY($1::int[])
       AND status = 'scheduled'
       AND start_time >= $2::date - 1
       AND start_time < $2::date + 1
       AND end_time > $2::date
       AND ($3::int IS NULL OR id <> $3)`,
    [employeeIds, date, ignoredId]
  );
  return result.rows.map((a) => ({
    employeeId: a.employee_id,
    start: toMinutesOnDate(a.start_time, date),
    end: toMinutesOnDate(a.end_time, date),
  }));
}

// Step 2. All the times at which these employees are busy on the date, sorted by start time. An appointment
// and a break may overlap, when the break was added after the appointment was booked.
async function getBusyTimes(employeeIds, date, ignoredId) {
  const appointments = await getAppointments(employeeIds, date, ignoredId);
  const breaks = await getBreaksOnDate(pool, employeeIds, date);
  return [...appointments, ...breaks].sort((a, b) => a.start - b.start);
}

// When an appointment is changed, its own time is offered too wherever it still fits, even if it isn't one of
// the round times (10:15 between 09:45 and 10:30), so the service can be replaced without moving the hour.
// Returns the slots with that time in its place. start: the time in minutes, or null for a new booking.
function addCurrentTime(slots, gaps, duration, start) {
  if (start === null || slots.includes(start)) return slots;
  const fits = gaps.some((gap) => start >= gap.start && start + duration <= gap.end);
  return fits ? [...slots, start].sort((a, b) => a - b) : slots;
}

// Runs the algorithm for every employee who gives the service.
// serviceId and date ("YYYY-MM-DD") are already checked by the route.
// appointment: the one being changed (from findAppointment()), or null for a new booking.
// Returns { employees: [{ id, full_name, slots: ['09:00', ...] }] }, with no slots for an employee who
// isn't free that day, or { error, status } if this business has no such service.
// No lock here: a slot can be taken a second later, so createAppointment() checks again when booking.
async function findAvailableSlots(businessId, serviceId, date, appointment = null) {
  const service = await getLengthAndPrice(pool, businessId, serviceId, appointment);
  if (!service) return { status: 404, error: 'SERVICE_NOT_FOUND' };
  const duration = service.duration_minutes;
  const [currentDate, currentTime] = appointment ? appointment.start_time.split(' ') : [];
  const currentStart = currentDate === date ? toMinutes(currentTime) : null;

  const employees = await getServiceEmployees(businessId, serviceId, date);
  const openingHours = await getOpeningHours(pool, businessId);
  const workingHours = await getWorkingHours(pool, businessId);
  const busyTimes = await getBusyTimes(employees.map((e) => e.id), date, appointment?.id ?? null);
  const weekday = getWeekday(date);
  const earliestStart = getEarliestStart(date);

  const findSlots = (employee) => {
    if (employee.is_day_off) return [];
    const ownHours = workingHours.filter((w) => w.employee_id === employee.id);
    const range = findWorkRange(openingHours, ownHours, weekday, earliestStart);
    if (!range) return [];
    const ownBusyTimes = busyTimes.filter((busy) => busy.employeeId === employee.id);
    const gaps = findGaps(range, ownBusyTimes);
    const slots = gaps.flatMap((gap) => findSlotsInGap(gap, duration));
    return addCurrentTime(slots, gaps, duration, currentStart).map(toTime);
  };
  return {
    employees: employees.map((e) => ({ id: e.id, full_name: e.full_name, slots: findSlots(e) })),
  };
}

module.exports = { MINUTES_PER_DAY, findGaps, findWorkRange, findAvailableSlots };
