// Program: manage_bookings.js – Process 6.0 Manage Bookings
// Package 3 – Booking, Cancellation and History (owner: Chan Hao Wen)
//
// GET  /api/manage_bookings          the student's upcoming bookings and booking history
// POST /api/manage_bookings/cancel   { ref }  cancel a booking; the seat becomes free at once

const express = require('express');
const { db } = require('../db');
const { requireRole } = require('../auth');
const { findMyBooking, myBookings, toBooking } = require('../bookings');

const router = express.Router();
router.use(requireRole('S'));

const cancelBooking = db.prepare(
  `UPDATE BOOKING_T SET bkg_status = 'X' WHERE bkg_ref = ? AND usr_id = ? AND bkg_status = 'C' AND bkg_boarded = 'N'`
);

router.get('/', (req, res) => {
  const all = myBookings(req.user.id).map(toBooking);
  const upcoming = all.filter((b) => b.status === 'Upcoming').reverse(); // soonest first
  const history = all.filter((b) => b.status !== 'Upcoming');
  res.json({ upcoming, history });
});

router.post('/cancel', (req, res) => {
  const ref = String((req.body && req.body.ref) || '');
  const row = findMyBooking(ref, req.user.id);
  if (!row) return res.status(404).json({ message: 'This booking was not found' });

  const booking = toBooking(row);
  if (booking.status === 'Cancelled') {
    return res.status(409).json({ message: 'This booking has already been cancelled' });
  }
  if (!booking.canCancel) {
    // departed, boarded, or the trip itself was cancelled
    return res.status(409).json({ message: 'This booking can no longer be cancelled' });
  }
  const result = cancelBooking.run(ref, req.user.id);
  if (result.changes !== 1) {
    return res.status(409).json({ message: 'This booking can no longer be cancelled' });
  }
  res.json({ message: 'Your booking has been cancelled' });
});

module.exports = router;
