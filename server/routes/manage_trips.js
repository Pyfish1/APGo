// Program: manage_trips.js – Process 8.0 Manage Buses, Routes & Schedules
// Package 5 – Admin Buses, Routes and Schedules (owner: Lee Weng Tim)
//
// GET  /api/manage_trips/options             routes and active buses for the trip form
// GET  /api/manage_trips?date=&route=        the trips on a date, with seats booked
// POST /api/manage_trips                     { date, time, route, bus }  add a trip
// PUT  /api/manage_trips/T0000003            { date, time, route, bus }  edit a scheduled trip
// POST /api/manage_trips/T0000003/cancel     cancel a scheduled trip

const express = require('express');
const { db, nextId, transaction, today, nowTime } = require('../db');
const { requireRole } = require('../auth');
const { isValidDate, clean } = require('../validate');
const { toTrip } = require('./view_trips');

const router = express.Router();
router.use(requireRole('A'));

const MSG_INVALID = 'Please complete all fields correctly';
const MSG_SAVED = 'Details saved';
const MSG_CLASH = 'This bus already has a trip at that time';

const routes = db.prepare('SELECT rte_id, rte_name FROM ROUTE_T ORDER BY rte_name');
const activeBuses = db.prepare(
  `SELECT bus_id, bus_plate_no, bus_capacity FROM BUS_T WHERE bus_status = 'A' ORDER BY bus_plate_no`
);
const getRoute = db.prepare('SELECT 1 FROM ROUTE_T WHERE rte_id = ?');
const getBus = db.prepare('SELECT bus_status, bus_capacity FROM BUS_T WHERE bus_id = ?');
const getTrip = db.prepare('SELECT * FROM TRIP_SEATS_V WHERE trp_id = ?');
const tripsOn = db.prepare('SELECT * FROM TRIP_SEATS_V WHERE trp_date = ? ORDER BY trp_dep_time, rte_name');
const tripsOnRoute = db.prepare(
  'SELECT * FROM TRIP_SEATS_V WHERE trp_date = ? AND rte_id = ? ORDER BY trp_dep_time'
);
// "Check the bus timetable in TRIP_T" (flowchart 8.0). The database also refuses a clash:
// UNIQUE (bus_id, trp_date, trp_dep_time) on TRIP_T.
const busClash = db.prepare(
  'SELECT trp_id FROM TRIP_T WHERE bus_id = ? AND trp_date = ? AND trp_dep_time = ? AND trp_id <> ?'
);
const highestSeatBooked = db.prepare(
  `SELECT MAX(bkg_seat_no) AS seat FROM BOOKING_T WHERE trp_id = ? AND bkg_status = 'C'`
);
const insertTrip = db.prepare(
  `INSERT INTO TRIP_T (trp_id, trp_date, trp_dep_time, trp_status, rte_id, bus_id) VALUES (?, ?, ?, 'S', ?, ?)`
);
const updateTrip = db.prepare(
  'UPDATE TRIP_T SET trp_date = ?, trp_dep_time = ?, rte_id = ?, bus_id = ? WHERE trp_id = ?'
);
const cancelTrip = db.prepare(`UPDATE TRIP_T SET trp_status = 'C' WHERE trp_id = ? AND trp_status = 'S'`);

function fail(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// Reads and checks the trip form. Throws an error with a status and message when it cannot be saved.
function readTrip(body, tripId = '') {
  const date = clean(body && body.date);
  const time = clean(body && body.time);
  const route = clean(body && body.route);
  const bus = clean(body && body.bus);
  if (!isValidDate(date) || !/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(time) ||
      !/^R[0-9]{4}$/.test(route) || !/^B[0-9]{4}$/.test(bus)) {
    throw fail(400, MSG_INVALID);
  }
  if (date < today() || (date === today() && time <= nowTime())) {
    throw fail(400, 'Please choose a date and time that has not passed');
  }
  if (!getRoute.get(route)) throw fail(400, MSG_INVALID);
  const busRow = getBus.get(bus);
  if (!busRow) throw fail(400, MSG_INVALID);
  if (busRow.bus_status !== 'A') throw fail(409, 'This bus is under maintenance');
  if (busClash.get(bus, date, time, tripId)) throw fail(409, MSG_CLASH);
  return { date, time, route, bus, capacity: Number(busRow.bus_capacity) };
}

function send(res, fn) {
  try {
    return fn();
  } catch (err) {
    if (err.status) return res.status(err.status).json({ message: err.message });
    if (/UNIQUE constraint failed: TRIP_T\.bus_id/.test(err.message)) {
      return res.status(409).json({ message: MSG_CLASH });
    }
    throw err;
  }
}

router.get('/options', (req, res) => {
  res.json({
    routes: routes.all().map((r) => ({ id: r.rte_id, name: r.rte_name })),
    buses: activeBuses.all().map((b) => ({ id: b.bus_id, plate: b.bus_plate_no, capacity: Number(b.bus_capacity) })),
  });
});

router.get('/', (req, res) => {
  const date = clean(req.query.date) || today();
  const route = clean(req.query.route);
  if (!isValidDate(date)) return res.status(400).json({ message: 'Please choose a valid date' });
  if (route && !/^R[0-9]{4}$/.test(route)) return res.status(400).json({ message: 'Please choose a valid route' });
  const rows = route ? tripsOnRoute.all(date, route) : tripsOn.all(date);
  res.json({ trips: rows.map((r) => ({ ...toTrip(r), busId: r.bus_id })) });
});

router.post('/', (req, res) =>
  send(res, () => {
    const id = transaction(() => {
      const trip = readTrip(req.body);
      const newId = nextId('TRIP_T');
      insertTrip.run(newId, trip.date, trip.time, trip.route, trip.bus);
      return newId;
    });
    res.status(201).json({ message: MSG_SAVED, id });
  })
);

router.put('/:id', (req, res) =>
  send(res, () => {
    const id = req.params.id;
    const row = /^T[0-9]{7}$/.test(id) ? getTrip.get(id) : null;
    if (!row) throw fail(404, 'This trip does not exist');
    if (toTrip(row).status !== 'Scheduled') throw fail(409, 'Only a scheduled trip that has not departed can be changed');
    transaction(() => {
      const trip = readTrip(req.body, id);
      if (row.seats_booked > 0 && (trip.date !== row.trp_date || trip.route !== row.rte_id)) {
        throw fail(409, 'Students have booked this trip, so its date and route cannot be changed. Cancel it instead');
      }
      const seat = highestSeatBooked.get(id).seat;
      if (seat && trip.capacity < Number(seat)) {
        throw fail(409, `This bus has ${trip.capacity} seats, but seat ${seat} is already booked on this trip`);
      }
      updateTrip.run(trip.date, trip.time, trip.route, trip.bus, id);
    });
    res.json({ message: MSG_SAVED });
  })
);

router.post('/:id/cancel', (req, res) =>
  send(res, () => {
    const id = req.params.id;
    const row = /^T[0-9]{7}$/.test(id) ? getTrip.get(id) : null;
    if (!row) throw fail(404, 'This trip does not exist');
    if (toTrip(row).status !== 'Scheduled') throw fail(409, 'Only a scheduled trip that has not departed can be cancelled');
    cancelTrip.run(id);
    res.json({ message: `The trip has been cancelled. ${row.seats_booked} student booking(s) on it now show as "Trip cancelled".` });
  })
);

module.exports = router;
