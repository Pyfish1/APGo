/*
 * Programmer    : Mr. Chan Hao Wen, G R O U P, Asia Pacific University of Technology & Innovation (APU)
 * Program Name  : booking_confirmation.js
 * Description   : Booking confirmation: returns the booking just made, with its reference, seat
 *                 and trip, for the confirmation page.
 * First Written : 03/12/2026
 * Last Modified : 07/12/2026
 */
// GET /api/booking_confirmation/BKG-000009   the booking just made: reference, seat and trip

const express = require('express');
const { RequireRole } = require('../auth');
const { FindMyBooking, ToBooking } = require('../bookings');

const router = express.Router();
router.use(RequireRole('S'));

router.get('/:ref', (req, res) => {
  // Only the signed-in student's own booking can be found.
  const row = FindMyBooking(req.params.ref, req.user.id);
  // Unknown reference, or another student's booking.
  if (!row) return res.status(404).json({ message: 'This booking was not found' });
  res.json({ booking: ToBooking(row) });
});

module.exports = router;
