/*
 * Programmer    : Mr. Wong Jia Hern, G R O U P, Asia Pacific University of Technology & Innovation (APU)
 * Program Name  : boarding.js
 * Description   : Trip and boarding look-ups shared by the shuttle staff programs: today's trips with
 *                 seats booked and boarded, and marking a booking in AP_BOOKING_T as boarded.
 * First Written : 21/12/2026
 * Last Modified : 21/12/2026
 */
// Used by staff_trips.js, validate_boarding.js and passenger_list.js (Package 4).
// This file is not a program, so it lives in server/ rather than server/routes/.

const { db, Today, NowTime, NowDateTime } = require('./db');

// One trip with its route, bus, seats booked and students boarded.
const TRIP_SELECT = `
  SELECT t.trp_id, t.trp_date, t.trp_dep_time, t.trp_status,
         r.rte_name, b.bus_plate_no, b.bus_capacity,
         (SELECT COUNT(*) FROM AP_BOOKING_T k
           WHERE k.trp_id = t.trp_id AND k.bkg_status = 'C') AS booked,
         (SELECT COUNT(*) FROM AP_BOOKING_T k
           WHERE k.trp_id = t.trp_id AND k.bkg_status = 'C' AND k.bkg_boarded = 'Y') AS boarded
    FROM AP_TRIP_T t
    JOIN AP_ROUTE_T r ON r.rte_id = t.rte_id
    JOIN AP_BUS_T b   ON b.bus_id = t.bus_id`;

const byId = db.prepare(`${TRIP_SELECT} WHERE t.trp_id = ?`);
const onDate = db.prepare(`${TRIP_SELECT} WHERE t.trp_date = ? ORDER BY t.trp_dep_time, r.rte_name`);
const boardBooking = db.prepare(
  `UPDATE AP_BOOKING_T SET bkg_boarded = 'Y', bkg_boarded_at = ?
    WHERE bkg_ref = ? AND trp_id = ? AND bkg_status = 'C' AND bkg_boarded = 'N'`
);
const findOnTrip = db.prepare(
  'SELECT bkg_status, bkg_boarded, bkg_boarded_at FROM AP_BOOKING_T WHERE bkg_ref = ? AND trp_id = ?'
);

// Scheduled, Departed (staff marked it, or its time has passed) or Cancelled.
function TripStatus(row) {
  if (row.trp_status === 'C') return 'Cancelled';
  const today = Today();
  if (row.trp_status === 'D' || row.trp_date < today ||
      (row.trp_date === today && row.trp_dep_time <= NowTime())) return 'Departed';
  return 'Scheduled';
}

// Turns a trip row into the trip the staff pages use.
function ToStaffTrip(row) {
  const status = TripStatus(row);
  return {
    id: row.trp_id,
    date: row.trp_date,
    time: row.trp_dep_time,
    routeName: row.rte_name,
    busPlate: row.bus_plate_no,
    capacity: Number(row.bus_capacity),
    booked: Number(row.booked),
    boarded: Number(row.boarded),
    status,
    // Tickets are checked at the bus door, so only on the day of the trip and before it leaves.
    canCheck: status === 'Scheduled' && row.trp_date === Today(),
  };
}

// The trip with this id, or null.
function FindTrip(id) {
  if (typeof id !== 'string' || !/^T[0-9]{7}$/.test(id)) return null;
  return byId.get(id) || null;
}

// Every trip on a date, earliest first.
function TripsOn(date) {
  return onDate.all(date);
}

// Why tickets cannot be checked on this trip now, or '' when they can.
function CannotCheck(trip) {
  if (trip.status === 'Cancelled') return 'This trip was cancelled';
  if (trip.status === 'Departed') return 'This trip has departed';
  if (!trip.canCheck) return 'Tickets can only be checked on the day of the trip';
  return '';
}

// Marks a booking on this trip as boarded. Returns { boardedAt } or { error, status }.
function MarkBoarded(trip, ref) {
  const why = CannotCheck(trip);
  if (why) return { status: 400, error: why };
  if (typeof ref !== 'string' || !/^BKG-[0-9]{6}$/.test(ref)) {
    return { status: 400, error: 'Please choose a passenger' };
  }
  const boardedAt = NowDateTime();
  // The WHERE only matches a confirmed booking on this trip that has not boarded yet,
  // so the same ticket can never be used twice, even if two staff scan it at once.
  const changed = boardBooking.run(boardedAt, ref, trip.id).changes;
  if (changed === 1) return { boardedAt };
  const row = findOnTrip.get(ref, trip.id);
  if (!row || row.bkg_status !== 'C') return { status: 404, error: 'This booking is not on this trip' };
  return { status: 409, error: 'This ticket has already been used', boardedAt: row.bkg_boarded_at };
}

module.exports = { FindTrip, TripsOn, ToStaffTrip, TripStatus, CannotCheck, MarkBoarded };
