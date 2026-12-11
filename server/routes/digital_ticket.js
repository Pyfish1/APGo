/*
 * Programmer    : Mr. Wong Jia Hern, G R O U P, Asia Pacific University of Technology & Innovation (APU)
 * Program Name  : digital_ticket.js
 * Description   : Digital ticket: returns the student's ticket for one booking with its status and
 *                 QR code, and the QR code alone as an SVG image.
 * First Written : 03/12/2026
 * Last Modified : 07/12/2026
 */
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

// Draws the QR code as SVG. Level M still scans with part of the code hidden.
function QrSvg(code) {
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
        // Name on the ticket, from the signed-in user.
        passenger: `${req.user.firstName} ${req.user.lastName}`,
        boardedAt: booking.boardedAt,
        qrSvg: showQr ? await QrSvg(row.bkg_qr_code) : null,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Used as an image by the booking confirmation page.
router.get('/:ref/qr.svg', async (req, res, next) => {
  try {
    const row = FindMyBooking(req.params.ref, req.user.id);
    if (!row || ToBooking(row).status !== 'Upcoming') return res.status(404).end();
    // no-store: the browser must not keep a copy of the QR code.
    res.type('image/svg+xml').set('Cache-Control', 'no-store').send(await QrSvg(row.bkg_qr_code));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
