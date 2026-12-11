/*
 * Programmer    : Mr. Chan Hao Wen, G R O U P, Asia Pacific University of Technology & Innovation (APU)
 * Program Name  : bookings.js
 * Description   : Booking look-ups shared by the booking programs and the digital ticket: finds a
 *                 student's bookings and works out the status of each one.
 * First Written : 03/12/2026
 * Last Modified : 07/12/2026
 */
// Used by booking_confirmation.js, manage_bookings.js, booking_details.js (Package 3)
// and digital_ticket.js (Package 4). This file is not a program, so it lives in server/
// rather than server/routes/.

const { db, Today, NowTime } = require('./db');

// One booking with its trip, route and bus, used by both look-ups below.
const BOOKING_SELECT = `
  SELECT k.bkg_id, k.bkg_ref, k.bkg_seat_no, k.bkg_datetime, k.bkg_status, k.bkg_qr_code,
         k.bkg_boarded, k.bkg_boarded_at, k.usr_id,
         t.trp_id, t.trp_date, t.trp_dep_time, t.trp_status,
         r.rte_id, r.rte_name, r.rte_origin, r.rte_destination,
         b.bus_plate_no
    FROM AP_BOOKING_T k
    JOIN AP_TRIP_T t  ON t.trp_id = k.trp_id
    JOIN AP_ROUTE_T r ON r.rte_id = t.rte_id
    JOIN AP_BUS_T b   ON b.bus_id = t.bus_id`;

// usr_id is in the WHERE, so a student can never read another student's booking.
const byRef = db.prepare(`${BOOKING_SELECT} WHERE k.bkg_ref = ? AND k.usr_id = ?`);
const byUser = db.prepare(
  `${BOOKING_SELECT} WHERE k.usr_id = ? ORDER BY t.trp_date DESC, t.trp_dep_time DESC, k.bkg_datetime DESC`
);

// True once the departure time has passed (or staff marked the trip as departed).
function HasDeparted(row) {
  if (row.trp_status === 'D') return true;
  const d = Today();
  return row.trp_date < d || (row.trp_date === d && row.trp_dep_time <= NowTime());
}

// What the student sees for a booking.
function BookingStatus(row) {
  if (row.bkg_status === 'X') return 'Cancelled';
  if (row.bkg_boarded === 'Y') return 'Boarded';
  if (row.trp_status === 'C') return 'Trip cancelled';
  if (HasDeparted(row)) return 'Not boarded';
  return 'Upcoming';
}

// Turns a booking row into the booking the pages use.
function ToBooking(row) {
  const status = BookingStatus(row);
  return {
    ref: row.bkg_ref,
    seat: Number(row.bkg_seat_no),
    bookedAt: row.bkg_datetime,
    status,
    // Only an upcoming booking can be cancelled.
    canCancel: status === 'Upcoming',
    boardedAt: row.bkg_boarded_at,
    trip: {
      id: row.trp_id,
      date: row.trp_date,
      time: row.trp_dep_time,
      routeName: row.rte_name,
      origin: row.rte_origin,
      destination: row.rte_destination,
      busPlate: row.bus_plate_no,
    },
  };
}

// The signed-in student's booking with this reference, or null (never another student's).
function FindMyBooking(ref, userId) {
  // Booking references look like BKG-000009.
  if (typeof ref !== 'string' || !/^BKG-[0-9]{6}$/.test(ref)) return null;
  return byRef.get(ref, userId) || null;
}

// All of a student's bookings, latest trip first.
function MyBookings(userId) {
  return byUser.all(userId);
}

module.exports = { FindMyBooking, MyBookings, ToBooking, BookingStatus, HasDeparted };
