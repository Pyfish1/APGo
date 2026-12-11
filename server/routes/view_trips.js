/*
 * Programmer    : Mr. Lam Ming Joe, G R O U P, Asia Pacific University of Technology & Innovation (APU)
 * Program Name  : view_trips.js
 * Description   : Trip search: lists the trips on a chosen date (and route) with the seats remaining
 *                 on each, for the live trip list. ToTrip here is shared with other programs.
 * First Written : 29/11/2026
 * Last Modified : 07/12/2026
 */
// GET /api/view_trips/routes                     routes for the search box
// GET /api/view_trips?route=R0001&date=2026-12-01 trips with seats remaining (route optional)

const express = require('express');
const { db, Today, NowTime } = require('../db');
const { RequireLogin } = require('../auth');
const { IsValidDate, Clean } = require('../validate');

const router = express.Router();
router.use(RequireLogin);

const listRoutes = db.prepare(
  'SELECT rte_id, rte_name, rte_origin, rte_destination FROM AP_ROUTE_T ORDER BY rte_name'
);
// Seats remaining = seat capacity - confirmed bookings (see AP_TRIP_SEATS_V in database/schema.sql)
const tripsForRoute = db.prepare(
  `SELECT * FROM AP_TRIP_SEATS_V WHERE trp_date = ? AND rte_id = ? ORDER BY trp_dep_time`
);
const tripsAllRoutes = db.prepare(
  `SELECT * FROM AP_TRIP_SEATS_V WHERE trp_date = ? ORDER BY trp_dep_time, rte_name`
);

// The routes for the search box drop-down.
router.get('/routes', (req, res) => {
  res.json({
    routes: listRoutes.all().map((r) => ({
      id: r.rte_id,
      name: r.rte_name,
      origin: r.rte_origin,
      destination: r.rte_destination,
    })),
  });
});

router.get('/', (req, res) => {
  const date = Clean(req.query.date) || Today();
  const route = Clean(req.query.route);

  if (!IsValidDate(date)) {
    return res.status(400).json({ message: 'Please choose a valid travel date' });
  }
  // Past dates cannot be searched.
  if (date < Today()) {
    return res.status(400).json({ message: 'Please choose today or a later date' });
  }
  // Route ids look like R0001.
  if (route && !/^R[0-9]{4}$/.test(route)) {
    return res.status(400).json({ message: 'Please choose a valid route' });
  }

  const rows = route ? tripsForRoute.all(date, route) : tripsAllRoutes.all(date);
  if (rows.length === 0) {
    return res.json({ trips: [], message: 'No trips are scheduled for this route and date' });
  }
  res.json({ trips: rows.map(ToTrip), updatedAt: new Date().toISOString() });
});

// Turns an AP_TRIP_SEATS_V row into the trip the pages use (shared with other programs).
function ToTrip(r) {
  // A trip counts as departed once its time has passed today, even before staff mark it.
  const departed = r.trp_status === 'D' || (r.trp_date === Today() && r.trp_dep_time <= NowTime());
  return {
    id: r.trp_id,
    date: r.trp_date,
    time: r.trp_dep_time,
    status: r.trp_status === 'C' ? 'Cancelled' : departed ? 'Departed' : 'Scheduled',
    routeId: r.rte_id,
    routeName: r.rte_name,
    busPlate: r.bus_plate_no,
    capacity: r.bus_capacity,
    seatsBooked: r.seats_booked,
    seatsRemaining: r.seats_remaining,
    // Can be booked only if scheduled, not departed and not full.
    bookable: r.trp_status === 'S' && !departed && r.seats_remaining > 0,
  };
}

module.exports = router;
module.exports.ToTrip = ToTrip;
