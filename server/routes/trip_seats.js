/*
 * Programmer    : Mr. Lam Ming Joe, G R O U P, Asia Pacific University of Technology & Innovation (APU)
 * Program Name  : trip_seats.js
 * Description   : Seat map data for one trip: the bus capacity, the seats already taken and the
 *                 signed-in student's own seat. The page asks again every 5 seconds.
 * First Written : 29/11/2026
 * Last Modified : 07/12/2026
 */
// GET /api/trip_seats/T0000003   seat map for one trip: capacity, taken seats, your own seat

const express = require('express');
const { db } = require('../db');
const { RequireLogin } = require('../auth');
const { ToTrip } = require('./view_trips');

const router = express.Router();
router.use(RequireLogin);

const getTrip = db.prepare('SELECT * FROM AP_TRIP_SEATS_V WHERE trp_id = ?');
const takenSeats = db.prepare(
  `SELECT bkg_seat_no, usr_id FROM AP_BOOKING_T
    WHERE trp_id = ? AND bkg_status = 'C' ORDER BY bkg_seat_no`
);

router.get('/:trpId', (req, res) => {
  const trpId = req.params.trpId;
  // Trip ids look like T0000003.
  if (!/^T[0-9]{7}$/.test(trpId)) {
    return res.status(400).json({ message: 'This trip does not exist' });
  }
  const row = getTrip.get(trpId);
  if (!row) {
    return res.status(404).json({ message: 'This trip does not exist' });
  }
  const seats = takenSeats.all(trpId);
  // The signed-in student's own seat, if they have booked one.
  const mine = seats.find((s) => s.usr_id === req.user.id);
  res.json({
    trip: ToTrip(row),
    origin: row.rte_origin,
    destination: row.rte_destination,
    // Only seat numbers are sent, never who booked them.
    taken: seats.map((s) => Number(s.bkg_seat_no)),
    mySeat: mine ? Number(mine.bkg_seat_no) : null,
    updatedAt: new Date().toISOString(),
  });
});

module.exports = router;
