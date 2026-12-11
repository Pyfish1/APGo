/*
 * Programmer    : Mr. Chan Hao Wen, G R O U P, Asia Pacific University of Technology & Innovation (APU)
 * Program Name  : booking_details.js
 * Description   : Booking details: returns one of the student's bookings in full, for the page
 *                 that shows it and offers the Cancel button.
 * First Written : 03/12/2026
 * Last Modified : 07/12/2026
 */
// GET /api/booking_details/BKG-000004   one booking in full. The page's Cancel button
//                                       calls POST /api/manage_bookings/cancel.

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
