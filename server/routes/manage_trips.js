/*
 * Programmer    : Mr. Lee Weng Tim, G R O U P, Asia Pacific University of Technology & Innovation (APU)
 * Program Name  : manage_trips.js
 * Description   : Manage the trip schedule for administrators: lists the trips on a date, adds
 *                 and edits trips, and cancels a scheduled trip.
 * First Written : 03/12/2026
 * Last Modified : 07/12/2026
 */
// GET  /api/manage_trips/options             routes and active buses for the trip form
// GET  /api/manage_trips?date=&route=        the trips on a date, with seats booked
// POST /api/manage_trips                     { date, time, route, bus }  add a trip
// PUT  /api/manage_trips/T0000003            { date, time, route, bus }  edit a scheduled trip
// POST /api/manage_trips/T0000003/cancel     cancel a scheduled trip

const express = require('express');
const { db, NextId, Transaction, Today, NowTime } = require('../db');
const { RequireRole } = require('../auth');
const { IsValidDate, Clean } = require('../validate');
const { ToTrip } = require('./view_trips');

const router = express.Router();
// Administrators only.
router.use(RequireRole('A'));

const MSG_INVALID = 'Please complete all fields correctly';
const MSG_SAVED = 'Details saved';
const MSG_CLASH = 'This bus already has a trip at that time';

// Drop-down options for the trip form.
const routes = db.prepare('SELECT rte_id, rte_name FROM AP_ROUTE_T ORDER BY rte_name');
const activeBuses = db.prepare(
  `SELECT bus_id, bus_plate_no, bus_capacity FROM AP_BUS_T WHERE bus_status = 'A' ORDER BY bus_plate_no`
);
const getRoute = db.prepare('SELECT 1 FROM AP_ROUTE_T WHERE rte_id = ?');
const getBus = db.prepare('SELECT bus_status, bus_capacity FROM AP_BUS_T WHERE bus_id = ?');
const getTrip = db.prepare('SELECT * FROM AP_TRIP_SEATS_V WHERE trp_id = ?');
const tripsOn = db.prepare('SELECT * FROM AP_TRIP_SEATS_V WHERE trp_date = ? ORDER BY trp_dep_time, rte_name');
const tripsOnRoute = db.prepare(
  'SELECT * FROM AP_TRIP_SEATS_V WHERE trp_date = ? AND rte_id = ? ORDER BY trp_dep_time'
);
// "Check the bus timetable in AP_TRIP_T" (flowchart 8.0). The database also refuses a clash:
// UNIQUE (bus_id, trp_date, trp_dep_time) on AP_TRIP_T.
const busClash = db.prepare(
  'SELECT trp_id FROM AP_TRIP_T WHERE bus_id = ? AND trp_date = ? AND trp_dep_time = ? AND trp_id <> ?'
);
const highestSeatBooked = db.prepare(
  `SELECT MAX(bkg_seat_no) AS seat FROM AP_BOOKING_T WHERE trp_id = ? AND bkg_status = 'C'`
);
const insertTrip = db.prepare(
  `INSERT INTO AP_TRIP_T (trp_id, trp_date, trp_dep_time, trp_status, rte_id, bus_id) VALUES (?, ?, ?, 'S', ?, ?)`
);
const updateTrip = db.prepare(
  'UPDATE AP_TRIP_T SET trp_date = ?, trp_dep_time = ?, rte_id = ?, bus_id = ? WHERE trp_id = ?'
);
const cancelTrip = db.prepare(`UPDATE AP_TRIP_T SET trp_status = 'C' WHERE trp_id = ? AND trp_status = 'S'`);

// Makes an error that carries the HTTP status to send back.
function Fail(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// Reads and checks the trip form. Throws an error with a status and message when it cannot be saved.
function ReadTrip(body, tripId = '') {
  const date = Clean(body && body.date);
  const time = Clean(body && body.time);
  const route = Clean(body && body.route);
  const bus = Clean(body && body.bus);
  if (!IsValidDate(date) || !/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(time) ||
      !/^R[0-9]{4}$/.test(route) || !/^B[0-9]{4}$/.test(bus)) {
    throw Fail(400, MSG_INVALID);
  }
  // A trip cannot be scheduled in the past.
  if (date < Today() || (date === Today() && time <= NowTime())) {
    throw Fail(400, 'Please choose a date and time that has not passed');
  }
  if (!getRoute.get(route)) throw Fail(400, MSG_INVALID);
  const busRow = getBus.get(bus);
  if (!busRow) throw Fail(400, MSG_INVALID);
  // A bus under maintenance cannot be given trips.
  if (busRow.bus_status !== 'A') throw Fail(409, 'This bus is under maintenance');
  if (busClash.get(bus, date, time, tripId)) throw Fail(409, MSG_CLASH);
  return { date, time, route, bus, capacity: Number(busRow.bus_capacity) };
}

// Runs a request handler and turns its errors into a JSON message.
function Send(res, fn) {
  try {
    return fn();
  } catch (err) {
    if (err.status) return res.status(err.status).json({ message: err.message });
    if (/UNIQUE constraint failed: AP_TRIP_T\.bus_id/.test(err.message)) {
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
  const date = Clean(req.query.date) || Today();
  const route = Clean(req.query.route);
  if (!IsValidDate(date)) return res.status(400).json({ message: 'Please choose a valid date' });
  if (route && !/^R[0-9]{4}$/.test(route)) return res.status(400).json({ message: 'Please choose a valid route' });
  const rows = route ? tripsOnRoute.all(date, route) : tripsOn.all(date);
  res.json({ trips: rows.map((r) => ({ ...ToTrip(r), busId: r.bus_id })) });
});

router.post('/', (req, res) =>
  Send(res, () => {
    const id = Transaction(() => {
      const trip = ReadTrip(req.body);
      const newId = NextId('AP_TRIP_T');
      insertTrip.run(newId, trip.date, trip.time, trip.route, trip.bus);
      return newId;
    });
    res.status(201).json({ message: MSG_SAVED, id });
  })
);

router.put('/:id', (req, res) =>
  Send(res, () => {
    const id = req.params.id;
    const row = /^T[0-9]{7}$/.test(id) ? getTrip.get(id) : null;
    if (!row) throw Fail(404, 'This trip does not exist');
    if (ToTrip(row).status !== 'Scheduled') throw Fail(409, 'Only a scheduled trip that has not departed can be changed');
    Transaction(() => {
      const trip = ReadTrip(req.body, id);
      // Booked students keep their date and route: only the time or bus may change.
      if (row.seats_booked > 0 && (trip.date !== row.trp_date || trip.route !== row.rte_id)) {
        throw Fail(409, 'Students have booked this trip, so its date and route cannot be changed. Cancel it instead');
      }
      // A smaller bus must still have every seat that is already booked.
      const seat = highestSeatBooked.get(id).seat;
      if (seat && trip.capacity < Number(seat)) {
        throw Fail(409, `This bus has ${trip.capacity} seats, but seat ${seat} is already booked on this trip`);
      }
      updateTrip.run(trip.date, trip.time, trip.route, trip.bus, id);
    });
    res.json({ message: MSG_SAVED });
  })
);

router.post('/:id/cancel', (req, res) =>
  Send(res, () => {
    const id = req.params.id;
    const row = /^T[0-9]{7}$/.test(id) ? getTrip.get(id) : null;
    if (!row) throw Fail(404, 'This trip does not exist');
    if (ToTrip(row).status !== 'Scheduled') throw Fail(409, 'Only a scheduled trip that has not departed can be cancelled');
    // Bookings stay, and show as 'Trip cancelled' to the students.
    cancelTrip.run(id);
    res.json({ message: `The trip has been cancelled. ${row.seats_booked} student booking(s) on it now show as "Trip cancelled".` });
  })
);

module.exports = router;
