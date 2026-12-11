/*
 * Programmer    : Mr. Lam Ming Joe, G R O U P, Asia Pacific University of Technology & Innovation (APU)
 * Program Name  : route_timetable.js
 * Description   : Route timetable: every route with its departures for the 7 days from a chosen
 *                 date. Anyone can view it, signed in or not.
 * First Written : 29/11/2026
 * Last Modified : 07/12/2026
 */
// GET /api/route_timetable?from=2026-12-01   every route and its departures for 7 days (public)

const express = require('express');
const { db, Today } = require('../db');
const { IsValidDate, Clean } = require('../validate');

const router = express.Router();
// The timetable always covers one week.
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
  // Work out the last date of the week (from + 6 days).
  const end = new Date(`${from}T00:00:00`);
  end.setDate(end.getDate() + DAYS - 1);
  const to = end.toLocaleDateString('en-CA');

  const trips = tripsBetween.all(from, to);
  const routes = listRoutes.all().map((r) => ({
    id: r.rte_id,
    name: r.rte_name,
    origin: r.rte_origin,
    destination: r.rte_destination,
    // Each route gets only its own trips.
    trips: trips
      .filter((t) => t.rte_id === r.rte_id)
      .map((t) => ({
        id: t.trp_id,
        date: t.trp_date,
        time: t.trp_dep_time,
        // Turn the status code into words.
        status: { S: 'Scheduled', D: 'Departed', C: 'Cancelled' }[t.trp_status],
        seatsRemaining: t.seats_remaining,
      })),
  }));
  res.json({ from, to, routes });
});

module.exports = router;
