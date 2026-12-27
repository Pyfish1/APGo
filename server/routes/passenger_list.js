/*
 * Programmer    : Mr. Wong Jia Hern, G R O U P, Asia Pacific University of Technology & Innovation (APU)
 * Program Name  : passenger_list.js
 * Description   : Passenger list of one trip for shuttle staff: every confirmed booking in
 *                 AP_BOOKING_T by seat with its boarding status, and marking a passenger as boarded.
 * First Written : 21/12/2026
 * Last Modified : 21/12/2026
 */
// GET  /api/passenger_list/T0000011         the trip, its counts and its passengers by seat number
// POST /api/passenger_list/T0000011/board   { ref }  mark a passenger as boarded by hand
//                                           (when the student's QR code cannot be scanned)

const express = require('express');
const { db } = require('../db');
const { RequireRole } = require('../auth');
const { Clean } = require('../validate');
const { FindTrip, ToStaffTrip, CannotCheck, MarkBoarded } = require('../boarding');

const router = express.Router();
// Authorised shuttle staff only.
router.use(RequireRole('T'));

// Confirmed bookings only: a cancelled booking is not a passenger.
const passengers = db.prepare(
  `SELECT k.bkg_ref, k.bkg_seat_no, k.bkg_boarded, k.bkg_boarded_at,
          u.usr_fname, u.usr_lname, u.usr_tp_no
     FROM AP_BOOKING_T k
     JOIN AP_USER_T u ON u.usr_id = k.usr_id
    WHERE k.trp_id = ? AND k.bkg_status = 'C'
    ORDER BY k.bkg_seat_no`
);

// The trip from the address, or a 404 reply.
function LoadTrip(req, res, next) {
  const row = FindTrip(req.params.trip);
  if (!row) return res.status(404).json({ message: 'This trip does not exist' });
  req.trip = ToStaffTrip(row);
  next();
}

// Turns a booking row into one line of the passenger list.
function ToPassenger(row) {
  return {
    seat: Number(row.bkg_seat_no),
    ref: row.bkg_ref,
    name: `${row.usr_fname} ${row.usr_lname}`,
    tpNumber: row.usr_tp_no,
    boarded: row.bkg_boarded === 'Y',
    boardedAt: row.bkg_boarded_at,
  };
}

router.get('/:trip', LoadTrip, (req, res) => {
  const list = passengers.all(req.trip.id).map(ToPassenger);
  const boarded = list.filter((p) => p.boarded).length;
  res.json({
    trip: req.trip,
    // Why passengers cannot be marked as boarded now ('' when they can).
    note: CannotCheck(req.trip),
    counts: { booked: list.length, boarded, toBoard: list.length - boarded },
    passengers: list,
    message: list.length ? '' : 'No passengers are booked on this trip',
  });
});

router.post('/:trip/board', LoadTrip, (req, res) => {
  const ref = Clean(req.body && req.body.ref).toUpperCase();
  const done = MarkBoarded(req.trip, ref);
  if (done.error) return res.status(done.status).json({ message: done.error });
  res.json({ message: `Seat marked as boarded at ${done.boardedAt.slice(11, 16)}`, boardedAt: done.boardedAt });
});

module.exports = router;
