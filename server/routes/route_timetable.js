// Program: route_timetable.js – Process 4.0 View Trips & Seat Availability
// Package 2 – Routes, Schedules and Live Seat Availability (owner: Lam Ming Joe)
//
// GET /api/route_timetable?from=2026-12-01   every route and its departures for 7 days (public)

const express = require('express');
const { db, Today } = require('../db');
const { IsValidDate, Clean } = require('../validate');

const router = express.Router();
const DAYS = 7;

const listRoutes = db.prepare(
  'SELECT rte_id, rte_name, rte_origin, rte_destination FROM AP_ROUTE_T ORDER BY rte_name'
);
const tripsBetween = db.prepare(
  `SELECT rte_id, trp_id, trp_date, trp_dep_time, trp_status, seats_remaining
     FROM AP_TRIP_SEATS_V
    WHERE trp_date BETWEEN ? AND ?
    ORDER BY trp_date, trp_dep_time`
);

router.get('/', (req, res) => {
  const from = Clean(req.query.from) || Today();
  if (!IsValidDate(from)) {
    return res.status(400).json({ message: 'Please choose a valid date' });
  }
  const end = new Date(`${from}T00:00:00`);
  end.setDate(end.getDate() + DAYS - 1);
  const to = end.toLocaleDateString('en-CA');

  const trips = tripsBetween.all(from, to);
  const routes = listRoutes.all().map((r) => ({
    id: r.rte_id,
    name: r.rte_name,
    origin: r.rte_origin,
    destination: r.rte_destination,
    trips: trips
      .filter((t) => t.rte_id === r.rte_id)
      .map((t) => ({
        id: t.trp_id,
        date: t.trp_date,
        time: t.trp_dep_time,
        status: { S: 'Scheduled', D: 'Departed', C: 'Cancelled' }[t.trp_status],
        seatsRemaining: t.seats_remaining,
      })),
  }));
  res.json({ from, to, routes });
});

module.exports = router;
