/*
 * Programmer    : Mr. Chan Hao Wen, G R O U P, Asia Pacific University of Technology & Innovation (APU)
 * Program Name  : manage_bookings.js
 * Description   : My bookings: lists the student's upcoming bookings and booking history, and
 *                 cancels a booking so its seat is free again at once.
 * First Written : 03/12/2026
 * Last Modified : 07/12/2026
 */
// GET  /api/manage_bookings          the student's upcoming bookings and booking history
// POST /api/manage_bookings/cancel   { ref }  cancel a booking; the seat becomes free at once

const express = require('express');
const { db } = require('../db');
const { RequireRole } = require('../auth');
const { FindMyBooking, MyBookings, ToBooking } = require('../bookings');

const router = express.Router();
router.use(RequireRole('S'));

// Cancels only this student's confirmed, not-boarded booking (status C to X).
const cancelBooking = db.prepare(
  `UPDATE AP_BOOKING_T SET bkg_status = 'X' WHERE bkg_ref = ? AND usr_id = ? AND bkg_status = 'C' AND bkg_boarded = 'N'`
);

router.get('/', (req, res) => {
  // Split into upcoming bookings and history (cancelled, boarded or past).
  const all = MyBookings(req.user.id).map(ToBooking);
  const upcoming = all.filter((b) => b.status === 'Upcoming').reverse(); // soonest first
  const history = all.filter((b) => b.status !== 'Upcoming');
  res.json({ upcoming, history });
});

router.post('/cancel', (req, res) => {
  const ref = String((req.body && req.body.ref) || '');
  const row = FindMyBooking(ref, req.user.id);
  if (!row) return res.status(404).json({ message: 'This booking was not found' });

  const booking = ToBooking(row);
  // Cancelling twice gives a clear message.
  if (booking.status === 'Cancelled') {
    return res.status(409).json({ message: 'This booking has already been cancelled' });
  }
  if (!booking.canCancel) {
    // departed, boarded, or the trip itself was cancelled
    return res.status(409).json({ message: 'This booking can no longer be cancelled' });
  }
  // changes is 0 if the booking changed meanwhile, for example it was just boarded.
  const result = cancelBooking.run(ref, req.user.id);
  if (result.changes !== 1) {
    return res.status(409).json({ message: 'This booking can no longer be cancelled' });
  }
  res.json({ message: 'Your booking has been cancelled' });
});

module.exports = router;
