/*
 * Programmer    : Mr. Lam Ming Joe, G R O U P, Asia Pacific University of Technology & Innovation (APU)
 * Program Name  : home.js
 * Description   : Student home page data: today's next departures with the seats remaining, and the
 *                 student's next upcoming booking.
 * First Written : 29/11/2026
 * Last Modified : 07/12/2026
 */
// GET /api/home   today's next departures and the student's next booking

const express = require('express');
const { db, Today, NowTime } = require('../db');
const { RequireRole } = require('../auth');
const { ToTrip } = require('./view_trips');

const router = express.Router();
// Only students have this home page; staff and administrators have their own.
router.use(RequireRole('S'));

// The next 6 scheduled trips today that have not left yet.
const nextDepartures = db.prepare(
  `SELECT * FROM AP_TRIP_SEATS_V
    WHERE trp_date = ? AND trp_dep_time > ? AND trp_status = 'S'
    ORDER BY trp_dep_time LIMIT 6`
);
// Read-only look at the student's own bookings (bookings themselves belong to Package 3).
const nextBooking = db.prepare(
  `SELECT k.bkg_ref, k.bkg_seat_no, t.trp_id, t.trp_date, t.trp_dep_time, r.rte_name
     FROM AP_BOOKING_T k
     JOIN AP_TRIP_T t ON t.trp_id = k.trp_id
     JOIN AP_ROUTE_T r ON r.rte_id = t.rte_id
    WHERE k.usr_id = ? AND k.bkg_status = 'C' AND t.trp_status = 'S'
      AND (t.trp_date > ? OR (t.trp_date = ? AND t.trp_dep_time > ?))
    ORDER BY t.trp_date, t.trp_dep_time LIMIT 1`
);

router.get('/', (req, res) => {
  // Today's date and the time now, so 'next' means after this moment.
  const d = Today();
  const t = NowTime();
  const booking = nextBooking.get(req.user.id, d, d, t);
  res.json({
    firstName: req.user.firstName,
    departures: nextDepartures.all(d, t).map(ToTrip),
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
