/*
 * Programmer    : Mr. Wong Jia Hern, G R O U P, Asia Pacific University of Technology & Innovation (APU)
 * Program Name  : validate_boarding.js
 * Description   : Validate a ticket at the bus door: checks a scanned QR code or booking reference
 *                 against AP_BOOKING_T for the chosen trip, and marks the passenger as boarded.
 * First Written : 21/12/2026
 * Last Modified : 21/12/2026
 */
// GET  /api/validate_boarding/trips            today's trips that tickets can be checked on
// GET  /api/validate_boarding/T0000011         the trip being checked
// POST /api/validate_boarding/T0000011/check   { code }  QR code or booking reference -> result
// POST /api/validate_boarding/T0000011/board   { ref }   mark the passenger as boarded
//
// A result is one of: Valid, Already used, Wrong trip, Invalid (flowchart 7.0).

const express = require('express');
const { db, Today } = require('../db');
const { RequireRole } = require('../auth');
const { Clean } = require('../validate');
const { FindTrip, TripsOn, ToStaffTrip, CannotCheck, MarkBoarded } = require('../boarding');

const router = express.Router();
// Authorised shuttle staff only.
router.use(RequireRole('T'));

const MSG_BLANK = 'Please scan a QR code or enter a booking reference';
const MSG_INVALID = 'Invalid: the code is unknown or the booking was cancelled';
const MSG_WRONG_TRIP = 'Wrong trip: the ticket is for another trip';

// A ticket with its passenger and trip.
const TICKET_SELECT = `
  SELECT k.bkg_ref, k.bkg_seat_no, k.bkg_status, k.bkg_boarded, k.bkg_boarded_at,
         u.usr_fname, u.usr_lname, u.usr_tp_no,
         t.trp_id, t.trp_date, t.trp_dep_time, t.trp_status, r.rte_name
    FROM AP_BOOKING_T k
    JOIN AP_USER_T u  ON u.usr_id = k.usr_id
    JOIN AP_TRIP_T t  ON t.trp_id = k.trp_id
    JOIN AP_ROUTE_T r ON r.rte_id = t.rte_id`;
const byRef = db.prepare(`${TICKET_SELECT} WHERE k.bkg_ref = ?`);
const byQr = db.prepare(`${TICKET_SELECT} WHERE k.bkg_qr_code = ?`);

// The ticket for a scanned QR code (64 letters and digits) or a typed booking reference.
function FindTicket(code) {
  if (/^BKG-[0-9]{6}$/i.test(code)) return byRef.get(code.toUpperCase()) || null;
  if (/^[0-9a-f]{64}$/i.test(code)) return byQr.get(code.toLowerCase()) || null;
  return null;
}

// What the staff member sees about a ticket.
function ToTicket(row) {
  return {
    ref: row.bkg_ref,
    seat: Number(row.bkg_seat_no),
    passenger: `${row.usr_fname} ${row.usr_lname}`,
    tpNumber: row.usr_tp_no,
    trip: { id: row.trp_id, date: row.trp_date, time: row.trp_dep_time, routeName: row.rte_name },
    boardedAt: row.bkg_boarded_at,
  };
}

// The trip from the address, or a 404 reply.
function LoadTrip(req, res, next) {
  const row = FindTrip(req.params.trip);
  if (!row) return res.status(404).json({ message: 'This trip does not exist' });
  req.trip = ToStaffTrip(row);
  next();
}

router.get('/trips', (req, res) => {
  const trips = TripsOn(Today()).map(ToStaffTrip).filter((t) => t.canCheck);
  res.json({ trips, message: trips.length ? '' : 'There are no more trips to check today' });
});

router.get('/:trip', LoadTrip, (req, res) => {
  res.json({ trip: req.trip, message: CannotCheck(req.trip) });
});

router.post('/:trip/check', LoadTrip, (req, res) => {
  const code = Clean(req.body && req.body.code);
  if (!code) return res.status(400).json({ message: MSG_BLANK });
  const why = CannotCheck(req.trip);
  if (why) return res.status(400).json({ message: why });

  const row = FindTicket(code);
  // Unknown code, cancelled booking or cancelled trip: the student cannot travel on this ticket.
  if (!row || row.bkg_status !== 'C' || row.trp_status === 'C') {
    return res.json({ result: 'Invalid', message: MSG_INVALID });
  }
  const ticket = ToTicket(row);
  if (row.trp_id !== req.trip.id) {
    return res.json({ result: 'Wrong trip', message: MSG_WRONG_TRIP, ticket });
  }
  if (row.bkg_boarded === 'Y') {
    return res.json({
      result: 'Already used',
      message: `Already used: this ticket was scanned at ${row.bkg_boarded_at.slice(11, 16)}`,
      ticket,
    });
  }
  res.json({ result: 'Valid', message: 'Valid ticket', ticket });
});

router.post('/:trip/board', LoadTrip, (req, res) => {
  const ref = Clean(req.body && req.body.ref).toUpperCase();
  const done = MarkBoarded(req.trip, ref);
  if (done.error) return res.status(done.status).json({ message: done.error, boardedAt: done.boardedAt });
  res.json({ message: `Boarded at ${done.boardedAt.slice(11, 16)}`, boardedAt: done.boardedAt });
});

module.exports = router;
