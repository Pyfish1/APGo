/*
 * Programmer    : Mr. Wong Jia Hern, G R O U P, Asia Pacific University of Technology & Innovation (APU)
 * Program Name  : staff_trips.js
 * Description   : Today's trips for authorised shuttle staff: every departure today with the seats
 *                 booked and students boarded from AP_TRIP_T and AP_BOOKING_T, and a summary.
 * First Written : 21/12/2026
 * Last Modified : 21/12/2026
 */
// GET /api/staff_trips      today's trips and the summary cards (the page asks again every 5 seconds)

const express = require('express');
const { Today } = require('../db');
const { RequireRole } = require('../auth');
const { TripsOn, ToStaffTrip } = require('../boarding');

const router = express.Router();
// Authorised shuttle staff only.
router.use(RequireRole('T'));

router.get('/', (req, res) => {
  const trips = TripsOn(Today()).map(ToStaffTrip);
  const running = trips.filter((t) => t.status !== 'Cancelled');
  const departed = trips.filter((t) => t.status === 'Departed');
  res.json({
    date: Today(),
    summary: {
      trips: trips.length,
      cancelled: trips.length - running.length,
      seatsBooked: running.reduce((n, t) => n + t.booked, 0),
      seatsOffered: running.reduce((n, t) => n + t.capacity, 0),
      boarded: running.reduce((n, t) => n + t.boarded, 0),
      // Students who booked a trip that has already left but were never scanned.
      notBoarded: departed.reduce((n, t) => n + t.booked - t.boarded, 0),
    },
    trips,
    message: trips.length ? '' : 'No trips are scheduled for today',
  });
});

module.exports = router;
