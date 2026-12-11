/*
 * Programmer    : Mr. Lee Weng Tim, G R O U P, Asia Pacific University of Technology & Innovation (APU)
 * Program Name  : manage_routes.js
 * Description   : Manage routes for administrators: lists every route, adds a route and edits a
 *                 route's name, origin and destination.
 * First Written : 03/12/2026
 * Last Modified : 07/12/2026
 */
// GET  /api/manage_routes        every route, with its number of upcoming trips
// POST /api/manage_routes        { name, origin, destination }  add a route
// PUT  /api/manage_routes/R0001  { name, origin, destination }  edit a route

const express = require('express');
const { db, NextId, Transaction, Today, NowTime } = require('../db');
const { RequireRole } = require('../auth');
const { Clean } = require('../validate');

const router = express.Router();
// Administrators only.
router.use(RequireRole('A'));

const MSG_INVALID = 'Please complete all fields correctly';
const MSG_SAVED = 'Details saved';
const MSG_DUPLICATE = 'A route with this name already exists';

// Each route with how many upcoming scheduled trips it has.
const listRoutes = db.prepare(
  `SELECT r.rte_id, r.rte_name, r.rte_origin, r.rte_destination,
          (SELECT COUNT(*) FROM AP_TRIP_T t
            WHERE t.rte_id = r.rte_id AND t.trp_status = 'S'
              AND (t.trp_date > ? OR (t.trp_date = ? AND t.trp_dep_time > ?))) AS upcoming_trips
     FROM AP_ROUTE_T r ORDER BY r.rte_id`
);
const getRoute = db.prepare('SELECT 1 FROM AP_ROUTE_T WHERE rte_id = ?');
// Another route already using this name (ignoring case).
const nameUsed = db.prepare('SELECT rte_id FROM AP_ROUTE_T WHERE rte_name = ? COLLATE NOCASE AND rte_id <> ?');
const insertRoute = db.prepare(
  'INSERT INTO AP_ROUTE_T (rte_id, rte_name, rte_origin, rte_destination) VALUES (?, ?, ?, ?)'
);
const updateRoute = db.prepare(
  'UPDATE AP_ROUTE_T SET rte_name = ?, rte_origin = ?, rte_destination = ? WHERE rte_id = ?'
);

// Name up to 50 characters; origin and destination up to 40 characters and not the same place.
function ReadRoute(body) {
  const name = Clean(body && body.name).replace(/\s+/g, ' ');
  const origin = Clean(body && body.origin).replace(/\s+/g, ' ');
  const destination = Clean(body && body.destination).replace(/\s+/g, ' ');
  const ok =
    name.length >= 3 && name.length <= 50 &&
    origin.length >= 2 && origin.length <= 40 &&
    destination.length >= 2 && destination.length <= 40 &&
    origin.toLowerCase() !== destination.toLowerCase();
  return ok ? { name, origin, destination } : null;
}

router.get('/', (req, res) => {
  const d = Today();
  res.json({
    routes: listRoutes.all(d, d, NowTime()).map((r) => ({
      id: r.rte_id,
      name: r.rte_name,
      origin: r.rte_origin,
      destination: r.rte_destination,
      upcomingTrips: r.upcoming_trips,
    })),
  });
});

router.post('/', (req, res) => {
  const route = ReadRoute(req.body);
  if (!route) return res.status(400).json({ message: MSG_INVALID });
  const id = Transaction(() => {
    // Check and insert in one transaction, so the name stays unique.
    if (nameUsed.get(route.name, '')) return null;
    const newId = NextId('AP_ROUTE_T');
    insertRoute.run(newId, route.name, route.origin, route.destination);
    return newId;
  });
  if (!id) return res.status(409).json({ message: MSG_DUPLICATE });
  res.status(201).json({ message: MSG_SAVED, id });
});

router.put('/:id', (req, res) => {
  const id = req.params.id;
  if (!/^R[0-9]{4}$/.test(id) || !getRoute.get(id)) {
    return res.status(404).json({ message: 'This route does not exist' });
  }
  const route = ReadRoute(req.body);
  if (!route) return res.status(400).json({ message: MSG_INVALID });
  if (nameUsed.get(route.name, id)) return res.status(409).json({ message: MSG_DUPLICATE });
  updateRoute.run(route.name, route.origin, route.destination, id);
  res.json({ message: MSG_SAVED });
});

module.exports = router;
