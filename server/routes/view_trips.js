// Program: view_trips.js – Process 4.0 View Trips & Seat Availability
// Package 2 – Routes, Schedules and Live Seat Availability (owner: Lam Ming Joe)
//
// GET /api/view_trips/routes                     routes for the search box
// GET /api/view_trips?route=R0001&date=2026-12-01 trips with seats remaining (route optional)

const express = require('express');
const { db, today, nowTime } = require('../db');
const { requireLogin } = require('../auth');
const { isValidDate, clean } = require('../validate');

const router = express.Router();
router.use(requireLogin);

const listRoutes = db.prepare(
  'SELECT rte_id, rte_name, rte_origin, rte_destination FROM ROUTE_T ORDER BY rte_name'
);
// Seats remaining = seat capacity - confirmed bookings (see TRIP_SEATS_V in database/schema.sql)
const tripsForRoute = db.prepare(
  `SELECT * FROM TRIP_SEATS_V WHERE trp_date = ? AND rte_id = ? ORDER BY trp_dep_time`
);
const tripsAllRoutes = db.prepare(
  `SELECT * FROM TRIP_SEATS_V WHERE trp_date = ? ORDER BY trp_dep_time, rte_name`
);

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
  const date = clean(req.query.date) || today();
  const route = clean(req.query.route);

  if (!isValidDate(date)) {
    return res.status(400).json({ message: 'Please choose a valid travel date' });
  }
  if (date < today()) {
    return res.status(400).json({ message: 'Please choose today or a later date' });
  }
  if (route && !/^R[0-9]{4}$/.test(route)) {
    return res.status(400).json({ message: 'Please choose a valid route' });
  }

  const rows = route ? tripsForRoute.all(date, route) : tripsAllRoutes.all(date);
  if (rows.length === 0) {
    return res.json({ trips: [], message: 'No trips are scheduled for this route and date' });
  }
  res.json({ trips: rows.map(toTrip), updatedAt: new Date().toISOString() });
});

function toTrip(r) {
  const departed = r.trp_status === 'D' || (r.trp_date === today() && r.trp_dep_time <= nowTime());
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
    bookable: r.trp_status === 'S' && !departed && r.seats_remaining > 0,
  };
}

module.exports = router;
module.exports.toTrip = toTrip;
