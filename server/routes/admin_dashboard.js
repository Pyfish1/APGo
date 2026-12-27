/*
 * Programmer    : Mr. Ivan Ho Jing Ming, G R O U P, Asia Pacific University of Technology & Innovation (APU)
 * Program Name  : admin_dashboard.js
 * Description   : Administrator dashboard: today's trips with how full each bus is, the summary
 *                 cards and the "needs attention" list, from AP_TRIP_T, AP_BOOKING_T and AP_BUS_T.
 * First Written : 21/12/2026
 * Last Modified : 21/12/2026
 */
// GET /api/admin_dashboard     cards, today's trips and needs attention (the page asks again every 5 seconds)

const express = require('express');
const { db, Today, NowTime } = require('../db');
const { RequireRole } = require('../auth');

const router = express.Router();
// Administrators only.
router.use(RequireRole('A'));

// A bus this full or fuller shows an orange bar and is listed under Needs attention.
const NEARLY_FULL = 0.9;

const tripsOn = db.prepare(
  'SELECT * FROM AP_TRIP_SEATS_V WHERE trp_date = ? ORDER BY trp_dep_time, rte_name'
);
// Students boarded today: on every trip, and on the trips that have already left.
const boardedOn = db.prepare(
  `SELECT COUNT(*) AS boarded,
          COALESCE(SUM(t.trp_status = 'D' OR t.trp_dep_time <= ?), 0) AS boardedDeparted
     FROM AP_BOOKING_T k JOIN AP_TRIP_T t ON t.trp_id = k.trp_id
    WHERE t.trp_date = ? AND t.trp_status <> 'C' AND k.bkg_status = 'C' AND k.bkg_boarded = 'Y'`
);
const weekBookings = db.prepare(
  `SELECT SUM(k.bkg_status = 'C') AS booked, SUM(k.bkg_status = 'X') AS cancelled
     FROM AP_BOOKING_T k JOIN AP_TRIP_T t ON t.trp_id = k.trp_id
    WHERE t.trp_date BETWEEN ? AND ?`
);
// Students booked on a trip today that has already left, whose ticket was never scanned.
const noShowsOn = db.prepare(
  `SELECT COUNT(*) AS n FROM AP_BOOKING_T k JOIN AP_TRIP_T t ON t.trp_id = k.trp_id
    WHERE t.trp_date = ? AND t.trp_status <> 'C' AND (t.trp_status = 'D' OR t.trp_dep_time <= ?)
      AND k.bkg_status = 'C' AND k.bkg_boarded = 'N'`
);
const busesInMaintenance = db.prepare(
  `SELECT bus_plate_no FROM AP_BUS_T WHERE bus_status = 'M' ORDER BY bus_plate_no`
);

// Adds days to a YYYY-MM-DD date.
function AddDays(iso, days) {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString('en-CA');
}

// Scheduled, Departed or Cancelled (a trip whose time has passed has departed).
function TripStatus(row) {
  if (row.trp_status === 'C') return 'Cancelled';
  if (row.trp_status === 'D' || row.trp_date < Today() ||
      (row.trp_date === Today() && row.trp_dep_time <= NowTime())) return 'Departed';
  return 'Scheduled';
}

// Turns a trip row into one line of the dashboard table.
function ToTrip(row) {
  const capacity = Number(row.bus_capacity);
  const booked = Number(row.seats_booked);
  return {
    id: row.trp_id,
    time: row.trp_dep_time,
    routeName: row.rte_name,
    busPlate: row.bus_plate_no,
    capacity,
    booked,
    full: capacity ? booked / capacity : 0,
    status: TripStatus(row),
  };
}

// Whole-number percentage, or 0 when there is nothing to divide by.
function Percent(part, whole) {
  return whole ? Math.round((part / whole) * 100) : 0;
}

router.get('/', (req, res) => {
  const today = Today();
  const trips = tripsOn.all(today).map(ToTrip);
  const running = trips.filter((t) => t.status !== 'Cancelled');
  const departed = trips.filter((t) => t.status === 'Departed');
  const seatsBooked = running.reduce((n, t) => n + t.booked, 0);
  const seatsOffered = running.reduce((n, t) => n + t.capacity, 0);
  const departedBookings = departed.reduce((n, t) => n + t.booked, 0);
  const board = boardedOn.get(NowTime(), today);
  const boarded = Number(board.boarded);
  // This week runs from Monday to Sunday.
  const monday = AddDays(today, -((new Date(`${today}T00:00:00`).getDay() + 6) % 7));
  const week = weekBookings.get(monday, AddDays(monday, 6));

  // Needs attention: each item is { before, strong, after } so the page can bold one part safely.
  const attention = [];
  for (const bus of busesInMaintenance.all()) {
    attention.push({ before: 'Bus ', strong: bus.bus_plate_no, after: ' is under maintenance.' });
  }
  const tomorrowFull = tripsOn.all(AddDays(today, 1)).map(ToTrip)
    .filter((t) => t.status === 'Scheduled' && t.full >= NEARLY_FULL).length;
  if (tomorrowFull) {
    attention.push({ before: '', strong: `${tomorrowFull} trip${tomorrowFull > 1 ? 's' : ''}`,
      after: ` tomorrow ${tomorrowFull > 1 ? 'are' : 'is'} 90% full or more.` });
  }
  const noShows = Number(noShowsOn.get(today, NowTime()).n);
  if (noShows) {
    attention.push({ before: '', strong: `${noShows} student${noShows > 1 ? 's' : ''}`,
      after: ' did not board their trip today.' });
  }

  res.json({
    date: today,
    cards: {
      trips: trips.length,
      departed: departed.length,
      cancelled: trips.length - running.length,
      seatsBooked,
      seatsOffered,
      seatsPercent: Percent(seatsBooked, seatsOffered),
      boarded,
      // Share of the students booked on trips that have left who actually boarded.
      boardedPercent: Percent(Number(board.boardedDeparted), departedBookings),
      weekBooked: Number(week.booked || 0),
      weekCancelled: Number(week.cancelled || 0),
    },
    trips,
    attention,
    message: trips.length ? '' : 'No trips are scheduled for today',
  });
});

module.exports = router;
