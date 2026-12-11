/*
 * Programmer    : Mr. Lee Weng Tim, G R O U P, Asia Pacific University of Technology & Innovation (APU)
 * Program Name  : manage_buses.js
 * Description   : Manage buses for administrators: lists every bus, adds a bus and edits a bus's
 *                 plate number, seat capacity and status.
 * First Written : 03/12/2026
 * Last Modified : 07/12/2026
 */
// GET  /api/manage_buses        every bus, with its number of upcoming trips
// POST /api/manage_buses        { plate, capacity, status }  add a bus
// PUT  /api/manage_buses/B0001  { plate, capacity, status }  edit a bus

const express = require('express');
const { db, NextId, Transaction, Today, NowTime } = require('../db');
const { RequireRole } = require('../auth');
const { Clean } = require('../validate');

const router = express.Router();
// Administrators only.
router.use(RequireRole('A'));

const MSG_INVALID = 'Please complete all fields correctly';
const MSG_SAVED = 'Details saved';

// Each bus with how many upcoming scheduled trips it has.
const listBuses = db.prepare(
  `SELECT b.bus_id, b.bus_plate_no, b.bus_capacity, b.bus_status,
          (SELECT COUNT(*) FROM AP_TRIP_T t
            WHERE t.bus_id = b.bus_id AND t.trp_status = 'S'
              AND (t.trp_date > ? OR (t.trp_date = ? AND t.trp_dep_time > ?))) AS upcoming_trips
     FROM AP_BUS_T b ORDER BY b.bus_id`
);
const getBus = db.prepare('SELECT * FROM AP_BUS_T WHERE bus_id = ?');
// Another bus already using this plate number (ignoring case).
const plateUsed = db.prepare('SELECT bus_id FROM AP_BUS_T WHERE bus_plate_no = ? COLLATE NOCASE AND bus_id <> ?');
const upcomingTrips = db.prepare(
  `SELECT COUNT(*) AS n FROM AP_TRIP_T
    WHERE bus_id = ? AND trp_status = 'S' AND (trp_date > ? OR (trp_date = ? AND trp_dep_time > ?))`
);
const insertBus = db.prepare(
  'INSERT INTO AP_BUS_T (bus_id, bus_plate_no, bus_capacity, bus_status) VALUES (?, ?, ?, ?)'
);
const updateBus = db.prepare(
  'UPDATE AP_BUS_T SET bus_plate_no = ?, bus_capacity = ?, bus_status = ? WHERE bus_id = ?'
);

// Turns an AP_BUS_T row into the bus the page uses.
function ToBus(r) {
  return {
    id: r.bus_id,
    plate: r.bus_plate_no,
    capacity: Number(r.bus_capacity),
    status: r.bus_status === 'M' ? 'Maintenance' : 'Active',
    upcomingTrips: r.upcoming_trips,
  };
}

// Plate number: 2 to 10 letters, digits and single spaces, with at least one letter and one digit.
// Capacity: a whole number of seats from 1 to 99. Status: A = Active, M = Under maintenance.
function ReadBus(body) {
  const plate = Clean(body && body.plate).toUpperCase().replace(/\s+/g, ' ');
  const capacity = Number(body && body.capacity);
  const status = Clean(body && body.status) || 'A';
  const ok =
    /^[A-Z0-9 ]{2,10}$/.test(plate) && /[A-Z]/.test(plate) && /[0-9]/.test(plate) &&
    Number.isInteger(capacity) && capacity >= 1 && capacity <= 99 &&
    (status === 'A' || status === 'M');
  return ok ? { plate, capacity, status } : null;
}

router.get('/', (req, res) => {
  const d = Today();
  res.json({ buses: listBuses.all(d, d, NowTime()).map(ToBus) });
});

router.post('/', (req, res) => {
  const bus = ReadBus(req.body);
  if (!bus) return res.status(400).json({ message: MSG_INVALID });
  const id = Transaction(() => {
    // Check and insert in one transaction, so two admins cannot add the same plate.
    if (plateUsed.get(bus.plate, '')) return null;
    const newId = NextId('AP_BUS_T');
    insertBus.run(newId, bus.plate, bus.capacity, bus.status);
    return newId;
  });
  if (!id) return res.status(409).json({ message: 'A bus with this plate number already exists' });
  res.status(201).json({ message: MSG_SAVED, id });
});

router.put('/:id', (req, res) => {
  const id = req.params.id;
  if (!/^B[0-9]{4}$/.test(id) || !getBus.get(id)) {
    return res.status(404).json({ message: 'This bus does not exist' });
  }
  const bus = ReadBus(req.body);
  if (!bus) return res.status(400).json({ message: MSG_INVALID });
  if (plateUsed.get(bus.plate, id)) {
    return res.status(409).json({ message: 'A bus with this plate number already exists' });
  }
  const d = Today();
  // A bus with upcoming trips cannot go into maintenance.
  if (bus.status === 'M' && upcomingTrips.get(id, d, d, NowTime()).n > 0) {
    return res.status(409).json({
      message: 'This bus has upcoming trips. Move them to another bus or cancel them first',
    });
  }
  try {
    updateBus.run(bus.plate, bus.capacity, bus.status, id);
  } catch (err) {
    // trg_bus_capacity_update in database/schema.sql
    if (/Capacity is smaller/.test(err.message)) {
      return res.status(409).json({ message: 'The capacity is smaller than a seat that students have already booked on this bus' });
    }
    throw err;
  }
  res.json({ message: MSG_SAVED });
});

module.exports = router;
