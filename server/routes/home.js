// Program: home.js – student home page
// Package 2 – Routes, Schedules and Live Seat Availability (owner: Lam Ming Joe)
//
// GET /api/home   today's next departures and the student's next booking

const express = require('express');
const { db, today, nowTime } = require('../db');
const { requireRole } = require('../auth');
const { toTrip } = require('./view_trips');

const router = express.Router();
router.use(requireRole('S'));

const nextDepartures = db.prepare(
  `SELECT * FROM TRIP_SEATS_V
    WHERE trp_date = ? AND trp_dep_time > ? AND trp_status = 'S'
    ORDER BY trp_dep_time LIMIT 6`
);
// Read-only look at the student's own bookings (bookings themselves belong to Package 3).
const nextBooking = db.prepare(
  `SELECT k.bkg_ref, k.bkg_seat_no, t.trp_id, t.trp_date, t.trp_dep_time, r.rte_name
     FROM BOOKING_T k
     JOIN TRIP_T t ON t.trp_id = k.trp_id
     JOIN ROUTE_T r ON r.rte_id = t.rte_id
    WHERE k.usr_id = ? AND k.bkg_status = 'C' AND t.trp_status = 'S'
      AND (t.trp_date > ? OR (t.trp_date = ? AND t.trp_dep_time > ?))
    ORDER BY t.trp_date, t.trp_dep_time LIMIT 1`
);

router.get('/', (req, res) => {
  const d = today();
  const t = nowTime();
  const booking = nextBooking.get(req.user.id, d, d, t);
  res.json({
    firstName: req.user.firstName,
    departures: nextDepartures.all(d, t).map(toTrip),
    nextBooking: booking
      ? {
          ref: booking.bkg_ref,
          seat: Number(booking.bkg_seat_no),
          tripId: booking.trp_id,
          date: booking.trp_date,
          time: booking.trp_dep_time,
          routeName: booking.rte_name,
        }
      : null,
  });
});

module.exports = router;
