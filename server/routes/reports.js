/*
 * Programmer    : Mr. Ivan Ho Jing Ming, G R O U P, Asia Pacific University of Technology & Innovation (APU)
 * Program Name  : reports.js
 * Description   : Reports for administrators (report design 7.0.8): bookings per trip, seat occupancy,
 *                 boarding records and peak travel times, from AP_TRIP_T and AP_BOOKING_T.
 * First Written : 21/12/2026
 * Last Modified : 21/12/2026
 */
// GET /api/reports/routes                                       routes for the Route filter
// GET /api/reports?type=occupancy&from=&to=&route=              one report for a period
//     type: bookings | occupancy | boarding | peak
//
// Every report comes back in the same shape, so the page draws all four the same way:
//   { title, number, filters, summary, tables: [{ heading, columns, rows, total }], notes, message }
// A table cell is text or a number, or { text, bar } to draw a bar that bar% long.

const express = require('express');
const { db, Today, NowTime } = require('../db');
const { RequireRole } = require('../auth');
const { IsValidDate, Clean } = require('../validate');

const router = express.Router();
// Administrators only.
router.use(RequireRole('A'));

const MSG_PERIOD = 'Please choose a valid period';
const MAX_DAYS = 92;
const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// Every trip that ran in the period (cancelled trips did not run), with its booking counts.
const tripsIn = db.prepare(
  `SELECT t.trp_id, t.trp_date, t.trp_dep_time, t.trp_status, r.rte_id, r.rte_name,
          b.bus_plate_no, b.bus_capacity,
          COALESCE(SUM(k.bkg_status = 'C'), 0)                         AS booked,
          COALESCE(SUM(k.bkg_status = 'X'), 0)                         AS cancelled,
          COALESCE(SUM(k.bkg_status = 'C' AND k.bkg_boarded = 'Y'), 0) AS boarded
     FROM AP_TRIP_T t
     JOIN AP_ROUTE_T r ON r.rte_id = t.rte_id
     JOIN AP_BUS_T b   ON b.bus_id = t.bus_id
     LEFT JOIN AP_BOOKING_T k ON k.trp_id = t.trp_id
    WHERE t.trp_date BETWEEN ? AND ? AND (? = '' OR t.rte_id = ?) AND t.trp_status <> 'C'
    GROUP BY t.trp_id
    ORDER BY t.trp_date, t.trp_dep_time, r.rte_name`
);
const passengersOf = db.prepare(
  `SELECT k.bkg_ref, k.bkg_seat_no, k.bkg_boarded, k.bkg_boarded_at, u.usr_fname, u.usr_lname, u.usr_tp_no
     FROM AP_BOOKING_T k JOIN AP_USER_T u ON u.usr_id = k.usr_id
    WHERE k.trp_id = ? AND k.bkg_status = 'C'
    ORDER BY k.bkg_seat_no`
);
const routes = db.prepare('SELECT rte_id, rte_name FROM AP_ROUTE_T ORDER BY rte_name');
const routeName = db.prepare('SELECT rte_name FROM AP_ROUTE_T WHERE rte_id = ?');

// Whole-number percentage, or 0 when there is nothing to divide by.
function Percent(part, whole) {
  return whole ? Math.round((part / whole) * 100) : 0;
}

// A cell with a bar, e.g. { text: '73%', bar: 73 }.
function Bar(percent) {
  return { text: `${percent}%`, bar: percent };
}

// True once a trip has left (staff marked it, or its departure time has passed).
function HasLeft(t) {
  return t.trp_status === 'D' || t.trp_date < Today() || (t.trp_date === Today() && t.trp_dep_time <= NowTime());
}

// Mon, Tue ... for a YYYY-MM-DD date.
function DayName(iso) {
  return DAY_NAMES[(new Date(`${iso}T00:00:00`).getDay() + 6) % 7];
}

// Adds up trips into { trips, offered, booked } for the occupancy tables.
function Totals(trips) {
  return trips.reduce((s, t) => ({ trips: s.trips + 1, offered: s.offered + Number(t.bus_capacity),
    booked: s.booked + Number(t.booked) }), { trips: 0, offered: 0, booked: 0 });
}

// Groups trips by a key, keeping the order the keys first appear in.
function GroupBy(trips, key) {
  const groups = new Map();
  for (const t of trips) {
    const k = key(t);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(t);
  }
  return groups;
}

// Report 1: every trip with seats booked, cancelled, boarded and no-shows.
function BookingsPerTrip(trips) {
  const rows = trips.map((t) => {
    const left = HasLeft(t);
    return [t.trp_id, t.trp_date, t.trp_dep_time, t.rte_name, t.bus_plate_no, Number(t.bus_capacity),
      Number(t.booked), Number(t.cancelled), left ? Number(t.boarded) : '–',
      left ? Number(t.booked) - Number(t.boarded) : '–', Bar(Percent(t.booked, t.bus_capacity))];
  });
  const sum = (i) => rows.reduce((n, r) => n + (typeof r[i] === 'number' ? r[i] : 0), 0);
  return {
    title: 'Bookings per Trip Report',
    number: 1,
    summary: [],
    tables: [{
      heading: '',
      columns: ['Trip', 'Date', 'Departure', 'Route', 'Bus', 'Seats', 'Booked', 'Cancelled', 'Boarded', 'No-show', 'Full'],
      numeric: [5, 6, 7, 8, 9, 10],
      dates: [1],
      rows,
      total: [`Total · ${rows.length} trips`, '', '', '', '', sum(5), sum(6), sum(7), sum(8), sum(9), `${Percent(sum(6), sum(5))}%`],
    }],
    notes: ['Booked = confirmed bookings. Cancelled = bookings the student cancelled (the seat was released for others). ' +
      'No-show = booked but the ticket was not scanned at boarding; it is shown once the trip has left. ' +
      'Full = booked seats as a share of the bus capacity.'],
  };
}

// Report 2: seats booked as a share of seats offered, by route and by day.
function SeatOccupancy(trips) {
  const all = Totals(trips);
  const table = (heading, groups) => ({
    heading,
    dates: heading === 'By day' ? [0] : [],
    columns: [heading === 'By route' ? 'Route' : 'Day', 'Trips', 'Seats offered', 'Seats booked', 'Occupancy'],
    numeric: [1, 2, 3, 4],
    rows: [...groups].map(([name, list]) => {
      const s = Totals(list);
      return [name, s.trips, s.offered, s.booked, Bar(Percent(s.booked, s.offered))];
    }),
    total: ['Whole period', all.trips, all.offered, all.booked, `${Percent(all.booked, all.offered)}%`],
  });
  const byRoute = table('By route', GroupBy(trips, (t) => t.rte_name));
  const fullest = byRoute.rows.slice().sort((a, b) => b[4].bar - a[4].bar)[0];
  return {
    title: 'Seat Occupancy Report',
    number: 2,
    summary: [[all.trips, 'trips run'], [all.offered, 'seats offered'], [all.booked, 'seats booked'],
      [`${Percent(all.booked, all.offered)}%`, 'average occupancy']],
    tables: [byRoute, table('By day', GroupBy(trips, (t) => t.trp_date))],
    notes: ['Occupancy = seats booked ÷ seats offered. Bars in orange are 90% full or more.',
      `The fullest route in this period was ${fullest[0]} (${fullest[4].text}).`],
  };
}

// Report 3: every confirmed booking on the trips that have left, and whether the student boarded.
function BoardingRecords(trips) {
  const left = trips.filter(HasLeft);
  const rows = [];
  for (const t of left) {
    for (const p of passengersOf.all(t.trp_id)) {
      const boarded = p.bkg_boarded === 'Y';
      rows.push([t.trp_date, t.trp_dep_time, t.rte_name, Number(p.bkg_seat_no), p.bkg_ref,
        `${p.usr_fname} ${p.usr_lname}`, p.usr_tp_no, boarded ? p.bkg_boarded_at.slice(11, 16) : '–',
        boarded ? 'Boarded' : 'Not boarded']);
    }
  }
  const booked = rows.length;
  const boarded = rows.filter((r) => r[8] === 'Boarded').length;
  const cancelled = left.reduce((n, t) => n + Number(t.cancelled), 0);
  return {
    title: 'Boarding Records Report',
    number: 3,
    summary: [[booked, 'seats booked'], [boarded, 'boarded'], [booked - boarded, 'did not board'],
      [cancelled, 'cancelled before departure']],
    tables: [{
      heading: '',
      columns: ['Date', 'Departure', 'Route', 'Seat', 'Reference', 'Student', 'TP number', 'Scanned at', 'Result'],
      numeric: [3],
      dates: [0],
      rows,
      total: null,
    }],
    notes: ['Each row is one confirmed booking on a trip that has left. "Scanned at" is the time the shuttle ' +
      'staff checked the student\'s ticket in validate_boarding.js. Trips still to leave are not listed.'],
    message: rows.length ? '' : 'No trips have left in this period yet',
  };
}

// Report 4: seats booked on each departure by weekday, to show the busiest times.
function PeakTravelTimes(trips) {
  const days = DAY_NAMES.filter((d) => trips.some((t) => DayName(t.trp_date) === d));
  const departures = [...GroupBy(trips, (t) => `${t.trp_dep_time}|${t.rte_name}`)]
    .sort(([a], [b]) => a.localeCompare(b));
  const rows = departures.map(([key, list]) => {
    const [time, route] = key.split('|');
    // Each cell is the average seats booked on that weekday (most periods have one of each weekday).
    const cells = days.map((d) => {
      const on = list.filter((t) => DayName(t.trp_date) === d);
      return on.length ? Math.round(on.reduce((n, t) => n + Number(t.booked), 0) / on.length) : '–';
    });
    const s = Totals(list);
    return [time, route, ...cells, Bar(Percent(s.booked, s.offered))];
  });
  const busiest = rows.slice().sort((a, b) => b[b.length - 1].bar - a[a.length - 1].bar).slice(0, 3)
    .map((r) => `${r[0]} ${r[1]}: ${r[r.length - 1].text} full on average`);
  return {
    title: 'Peak Travel Times Report',
    number: 4,
    summary: [],
    tables: [{
      heading: '',
      columns: ['Departure', 'Route', ...days, 'Average'],
      numeric: days.map((_, i) => i + 2).concat(days.length + 2),
      dates: [],
      rows,
      total: null,
    }],
    notes: ['Each day column is the number of seats booked on that departure on that weekday ' +
      '(the average when the period has more than one). Average = seats booked ÷ seats offered.',
    `Busiest departures: ${busiest.join('; ')}.`],
  };
}

const REPORTS = { bookings: BookingsPerTrip, occupancy: SeatOccupancy, boarding: BoardingRecords, peak: PeakTravelTimes };

router.get('/routes', (req, res) => {
  res.json({ routes: routes.all().map((r) => ({ id: r.rte_id, name: r.rte_name })) });
});

router.get('/', (req, res) => {
  const type = Clean(req.query.type);
  const from = Clean(req.query.from);
  const to = Clean(req.query.to);
  const route = Clean(req.query.route);
  if (!REPORTS[type]) return res.status(400).json({ message: 'Please choose a report' });
  if (!IsValidDate(from) || !IsValidDate(to) || from > to ||
      (new Date(`${to}T00:00:00`) - new Date(`${from}T00:00:00`)) / 864e5 >= MAX_DAYS) {
    return res.status(400).json({ message: MSG_PERIOD });
  }
  const routeRow = route ? (/^R[0-9]{4}$/.test(route) && routeName.get(route)) : null;
  if (route && !routeRow) return res.status(400).json({ message: 'Please complete all fields correctly' });

  const trips = tripsIn.all(from, to, route, route);
  const filters = { from, to, route: routeRow ? routeRow.rte_name : 'All routes', trips: trips.length };
  if (!trips.length) {
    return res.json({ report: null, filters, message: 'No trips were found for this period' });
  }
  const report = REPORTS[type](trips);
  res.json({ report, filters, message: report.message || '' });
});

module.exports = router;
