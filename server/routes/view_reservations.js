/*
 * Programmer    : Mr. Ivan Ho Jing Ming, G R O U P, Asia Pacific University of Technology & Innovation (APU)
 * Program Name  : view_reservations.js
 * Description   : All bookings for administrators: every booking in AP_BOOKING_T with its student and
 *                 trip, filtered by trip date, route, status and a search, a page at a time.
 * First Written : 21/12/2026
 * Last Modified : 21/12/2026
 */
// GET /api/view_reservations/routes                                 routes for the Route filter
// GET /api/view_reservations?from=&to=&route=&status=&q=&page=      one page of bookings, newest first
// GET /api/view_reservations/BKG-000004                             one booking in full

const express = require('express');
const { db } = require('../db');
const { RequireRole } = require('../auth');
const { IsValidDate, Clean } = require('../validate');
const { BookingStatus } = require('../bookings');

const router = express.Router();
// Administrators only.
router.use(RequireRole('A'));

const PAGE_SIZE = 20;
const STATUSES = ['Upcoming', 'Boarded', 'Not boarded', 'Cancelled', 'Trip cancelled'];

const BOOKING_SELECT = `
  SELECT k.bkg_ref, k.bkg_seat_no, k.bkg_datetime, k.bkg_status, k.bkg_boarded, k.bkg_boarded_at,
         u.usr_id, u.usr_fname, u.usr_lname, u.usr_tp_no, u.usr_email_id, u.usr_contact_no,
         t.trp_id, t.trp_date, t.trp_dep_time, t.trp_status,
         r.rte_id, r.rte_name, b.bus_plate_no
    FROM AP_BOOKING_T k
    JOIN AP_USER_T u  ON u.usr_id = k.usr_id
    JOIN AP_TRIP_T t  ON t.trp_id = k.trp_id
    JOIN AP_ROUTE_T r ON r.rte_id = t.rte_id
    JOIN AP_BUS_T b   ON b.bus_id = t.bus_id`;
// Empty filters match everything. The search looks in the reference, name, TP number and email id.
const search = db.prepare(`${BOOKING_SELECT}
   WHERE (? = '' OR t.trp_date >= ?) AND (? = '' OR t.trp_date <= ?) AND (? = '' OR r.rte_id = ?)
     AND (? = '' OR k.bkg_ref LIKE ? OR (u.usr_fname || ' ' || u.usr_lname) LIKE ?
          OR u.usr_tp_no LIKE ? OR u.usr_email_id LIKE ?)
   ORDER BY k.bkg_datetime DESC, k.bkg_ref DESC`);
const byRef = db.prepare(`${BOOKING_SELECT} WHERE k.bkg_ref = ?`);
const routes = db.prepare('SELECT rte_id, rte_name FROM AP_ROUTE_T ORDER BY rte_name');

// Turns a booking row into one line of the list.
function ToBooking(row) {
  return {
    ref: row.bkg_ref,
    student: `${row.usr_fname} ${row.usr_lname}`,
    tpNumber: row.usr_tp_no,
    seat: Number(row.bkg_seat_no),
    status: BookingStatus(row),
    trip: { id: row.trp_id, date: row.trp_date, time: row.trp_dep_time, routeName: row.rte_name },
  };
}

// The same booking with every detail, for View.
function ToBookingDetails(row) {
  return {
    ...ToBooking(row),
    studentId: row.usr_id,
    email: row.usr_email_id,
    contact: row.usr_contact_no,
    busPlate: row.bus_plate_no,
    bookedAt: row.bkg_datetime,
    boardedAt: row.bkg_boarded_at,
  };
}

router.get('/routes', (req, res) => {
  res.json({ routes: routes.all().map((r) => ({ id: r.rte_id, name: r.rte_name })) });
});

router.get('/:ref', (req, res) => {
  const ref = Clean(req.params.ref).toUpperCase();
  const row = /^BKG-[0-9]{6}$/.test(ref) ? byRef.get(ref) : null;
  if (!row) return res.status(404).json({ message: 'This booking was not found' });
  res.json({ booking: ToBookingDetails(row) });
});

router.get('/', (req, res) => {
  const from = Clean(req.query.from);
  const to = Clean(req.query.to);
  const route = Clean(req.query.route);
  const status = Clean(req.query.status);
  const q = Clean(req.query.q);
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);

  if ((from && !IsValidDate(from)) || (to && !IsValidDate(to)) || (from && to && from > to)) {
    return res.status(400).json({ message: 'Please choose a valid date range' });
  }
  if ((route && !/^R[0-9]{4}$/.test(route)) || (status && !STATUSES.includes(status)) || q.length > 50) {
    return res.status(400).json({ message: 'Please complete all fields correctly' });
  }

  // % and _ in the search are matched as ordinary characters.
  const like = `%${q.replace(/[%_]/g, '')}%`;
  let rows = search.all(from, from, to, to, route, route, q, like, like, like, like).map(ToBooking);
  // The status depends on the time now (Upcoming becomes Not boarded once the bus leaves), so filter here.
  if (status) rows = rows.filter((b) => b.status === status);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const shown = Math.min(page, pages);
  res.json({
    bookings: rows.slice((shown - 1) * PAGE_SIZE, shown * PAGE_SIZE),
    total: rows.length,
    page: shown,
    pages,
    pageSize: PAGE_SIZE,
    message: rows.length ? '' : 'No bookings match the filters',
  });
});

module.exports = router;
