// Program: trip_seats.js – Process 4.0 View Trips & Seat Availability
// Package 2 – Routes, Schedules and Live Seat Availability (owner: Lam Ming Joe)
//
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
  if (!/^T[0-9]{7}$/.test(trpId)) {
    return res.status(400).json({ message: 'This trip does not exist' });
  }
  const row = getTrip.get(trpId);
  if (!row) {
    return res.status(404).json({ message: 'This trip does not exist' });
  }
  const seats = takenSeats.all(trpId);
  const mine = seats.find((s) => s.usr_id === req.user.id);
  res.json({
    trip: ToTrip(row),
    origin: row.rte_origin,
    destination: row.rte_destination,
    taken: seats.map((s) => Number(s.bkg_seat_no)),
    mySeat: mine ? Number(mine.bkg_seat_no) : null,
    updatedAt: new Date().toISOString(),
  });
});

module.exports = router;
