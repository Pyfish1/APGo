// Program: booking_details.js – Process 6.0 Manage Bookings
// Package 3 – Booking, Cancellation and History (owner: Chan Hao Wen)
//
// GET /api/booking_details/BKG-000004   one booking in full. The page's Cancel button
//                                       calls POST /api/manage_bookings/cancel.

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
