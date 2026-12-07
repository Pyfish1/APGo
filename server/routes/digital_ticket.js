// Program: digital_ticket.js – Process 7.0 Validate Ticket & Boarding (the student's side)
// Package 4 – QR Tickets and Staff Boarding (owner: Wong Jia Hern)
//
// GET /api/digital_ticket/BKG-000004          the ticket: trip, seat, status and QR code (as SVG)
// GET /api/digital_ticket/BKG-000004/qr.svg   the QR code alone, as an image
//
// The QR code holds the booking's bkg_qr_code: a random 64-character code that cannot be
// guessed from the booking reference. Shuttle staff scan it in validate_boarding (Sprint 3).

const express = require('express');
const QRCode = require('qrcode');
const { RequireRole } = require('../auth');
const { FindMyBooking, ToBooking } = require('../bookings');

const router = express.Router();
router.use(RequireRole('S'));

// Ticket status shown to the student and the shuttle staff.
const TICKET_STATUS = {
  Upcoming: 'Valid',
  Boarded: 'Used',
  Cancelled: 'Cancelled',
  'Trip cancelled': 'Trip cancelled',
  'Not boarded': 'Expired',
};

function qrSvg(code) {
  return QRCode.toString(code, { type: 'svg', errorCorrectionLevel: 'M', margin: 2 });
}

router.get('/:ref', async (req, res, next) => {
  try {
    const row = FindMyBooking(req.params.ref, req.user.id);
    if (!row) return res.status(404).json({ message: 'This ticket was not found' });
    const booking = ToBooking(row);
    const status = TICKET_STATUS[booking.status];
    // A cancelled or expired ticket has no QR code, so it cannot be shown at the bus door.
    const showQr = status === 'Valid' || status === 'Used';
    res.json({
      ticket: {
        ref: booking.ref,
        status,
        seat: booking.seat,
        trip: booking.trip,
        passenger: `${req.user.firstName} ${req.user.lastName}`,
        boardedAt: booking.boardedAt,
        qrSvg: showQr ? await qrSvg(row.bkg_qr_code) : null,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:ref/qr.svg', async (req, res, next) => {
  try {
    const row = FindMyBooking(req.params.ref, req.user.id);
    if (!row || ToBooking(row).status !== 'Upcoming') return res.status(404).end();
    res.type('image/svg+xml').set('Cache-Control', 'no-store').send(await qrSvg(row.bkg_qr_code));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
