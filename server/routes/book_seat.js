/*
 * Programmer    : Mr. Chan Hao Wen, G R O U P, Asia Pacific University of Technology & Innovation (APU)
 * Program Name  : book_seat.js
 * Description   : Books a seat: checks the chosen trip and seat, then saves the booking with a
 *                 booking reference and a QR code. Two students cannot book the same seat.
 * First Written : 03/12/2026
 * Last Modified : 07/12/2026
 */
// GET  /api/book_seat?trip=T0000003&seat=12   check the chosen trip and seat before confirming
// POST /api/book_seat  { trip, seat }          book the seat; replies with the booking reference
//
// The database also refuses a double booking (see the unique indexes on AP_BOOKING_T in
// database/schema.sql), so two students pressing "Book" at the same moment cannot both get the seat.

const crypto = require('node:crypto');
const express = require('express');
const { db, NextId, Transaction, NowDateTime } = require('../db');
const { RequireRole } = require('../auth');
const { ToTrip } = require('./view_trips');

const router = express.Router();
router.use(RequireRole('S'));

const MSG_SEAT_TAKEN = 'This seat has just been booked, please choose another seat';
const MSG_ALREADY_BOOKED = 'You already have a booking on this trip';

const getTrip = db.prepare('SELECT * FROM AP_TRIP_SEATS_V WHERE trp_id = ?');
const seatTaken = db.prepare(
  `SELECT 1 FROM AP_BOOKING_T WHERE trp_id = ? AND bkg_seat_no = ? AND bkg_status = 'C'`
);
// A student may have only one confirmed booking per trip.
const myBookingOnTrip = db.prepare(
  `SELECT bkg_ref, bkg_seat_no FROM AP_BOOKING_T WHERE usr_id = ? AND trp_id = ? AND bkg_status = 'C'`
);
const refExists = db.prepare('SELECT 1 FROM AP_BOOKING_T WHERE bkg_ref = ?');
const insertBooking = db.prepare(
  `INSERT INTO AP_BOOKING_T (bkg_id, bkg_ref, bkg_seat_no, bkg_datetime, bkg_status, bkg_qr_code, usr_id, trp_id)
   VALUES (?, ?, ?, ?, 'C', ?, ?, ?)`
);

// Checks the trip and seat. Returns { status, message } when the booking cannot go ahead.
function CheckBooking(tripId, seat, userId) {
  if (!/^T[0-9]{7}$/.test(tripId || '')) return { status: 400, message: 'Please choose a trip' };
  const row = getTrip.get(tripId);
  if (!row) return { status: 404, message: 'This trip does not exist' };
  const trip = ToTrip(row);
  // The seat must exist on this bus.
  if (!Number.isInteger(seat) || seat < 1 || seat > trip.capacity) {
    return { status: 400, message: 'Please choose a seat on the seat map', trip };
  }
  // Cancelled or departed trips cannot be booked.
  if (trip.status !== 'Scheduled') {
    return { status: 409, message: `This trip is ${trip.status.toLowerCase()} and cannot be booked`, trip };
  }
  if (seatTaken.get(tripId, seat)) return { status: 409, message: MSG_SEAT_TAKEN, trip, seatTaken: true };
  const mine = myBookingOnTrip.get(userId, tripId);
  if (mine) return { status: 409, message: MSG_ALREADY_BOOKED, trip, ref: mine.bkg_ref };
  return { trip };
}

// The trip details shown on the confirm booking page.
function TripSummary(row, trip) {
  return {
    id: trip.id,
    date: trip.date,
    time: trip.time,
    routeName: trip.routeName,
    origin: row.rte_origin,
    destination: row.rte_destination,
    busPlate: trip.busPlate,
    seatsRemaining: trip.seatsRemaining,
  };
}

router.get('/', (req, res) => {
  // GET only checks; nothing is saved yet.
  const tripId = String(req.query.trip || '');
  const seat = Number(req.query.seat);
  const result = CheckBooking(tripId, seat, req.user.id);
  const row = getTrip.get(tripId);
  const trip = row ? TripSummary(row, ToTrip(row)) : null;
  if (result.status) {
    return res.status(result.status).json({ message: result.message, trip, seat, ref: result.ref });
  }
  res.json({ trip, seat });
});

// POST books the seat inside a transaction.
router.post('/', (req, res) => {
  const tripId = String((req.body && req.body.trip) || '');
  const seat = Number(req.body && req.body.seat);
  try {
    const booking = Transaction(() => {
      // Check the seat again inside the transaction: another student may have just taken it.
      const result = CheckBooking(tripId, seat, req.user.id);
      if (result.status) {
        const err = new Error(result.message);
        err.status = result.status;
        err.ref = result.ref;
        throw err;
      }
      const id = NextId('AP_BOOKING_T'); // K000000009
      let ref = 'BKG-' + String(Number(id.slice(1))).padStart(6, '0'); // BKG-000009
      while (refExists.get(ref)) ref = 'BKG-' + crypto.randomInt(100000, 1000000);
      const qrCode = crypto.randomBytes(32).toString('hex'); // 64 characters, unguessable
      insertBooking.run(id, ref, seat, NowDateTime(), qrCode, req.user.id, tripId);
      return { id, ref };
    });
    res.status(201).json({ message: 'Your seat has been booked', ref: booking.ref });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ message: err.message, ref: err.ref });
    // Safety net: the unique indexes on AP_BOOKING_T stopped a double booking.
    if (/ux_booking_seat_taken|AP_BOOKING_T\.trp_id, AP_BOOKING_T\.bkg_seat_no/.test(err.message)) {
      return res.status(409).json({ message: MSG_SEAT_TAKEN });
    }
    if (/ux_booking_one_per_student|AP_BOOKING_T\.usr_id, AP_BOOKING_T\.trp_id/.test(err.message)) {
      return res.status(409).json({ message: MSG_ALREADY_BOOKED });
    }
    if (/not open for booking|outside the bus capacity/.test(err.message)) {
      return res.status(409).json({ message: err.message });
    }
    throw err;
  }
});

module.exports = router;
