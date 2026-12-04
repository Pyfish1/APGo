// Program: booking_confirmation.js – Process 5.0 Book a Seat
// Package 3 – Booking, Cancellation and History (owner: Chan Hao Wen)
//
// GET /api/booking_confirmation/BKG-000009   the booking just made: reference, seat and trip

const express = require('express');
const { requireRole } = require('../auth');
const { findMyBooking, toBooking } = require('../bookings');

const router = express.Router();
router.use(requireRole('S'));

router.get('/:ref', (req, res) => {
  const row = findMyBooking(req.params.ref, req.user.id);
  if (!row) return res.status(404).json({ message: 'This booking was not found' });
  res.json({ booking: toBooking(row) });
});

module.exports = router;
