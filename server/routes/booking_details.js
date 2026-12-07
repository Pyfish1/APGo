// Program: booking_details.js – Process 6.0 Manage Bookings
// Package 3 – Booking, Cancellation and History (owner: Chan Hao Wen)
//
// GET /api/booking_details/BKG-000004   one booking in full. The page's Cancel button
//                                       calls POST /api/manage_bookings/cancel.

const express = require('express');
const { RequireRole } = require('../auth');
const { FindMyBooking, ToBooking } = require('../bookings');

const router = express.Router();
router.use(RequireRole('S'));

router.get('/:ref', (req, res) => {
  const row = FindMyBooking(req.params.ref, req.user.id);
  if (!row) return res.status(404).json({ message: 'This booking was not found' });
  res.json({ booking: ToBooking(row) });
});

module.exports = router;
