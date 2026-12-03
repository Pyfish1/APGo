# Sprint 2 – Hand-off

Sprint 2 adds seat booking (Package 3), the digital ticket with its QR code (Package 4, `digital_ticket` only) and the administrator's buses, routes and trip schedule (Package 5).

**Push order for Sprints 1 and 2 together:** Ian (his Sprint 1 and Sprint 2 files in one commit), then Isaac, Joe, Hao Wen, Jia Hern and Weng Tim. Each one uses files from the people before them.
The Sprint 2 files are:

## 1. Ian Aloysius David – Package 7 updates (commit first)

```
server.js                  administrators land on the trip schedule until Package 6 adds the dashboard
public/js/common.js        menu links for My bookings, Trips, Routes, Buses; APGo.statusBadge() for status labels
package.json               adds the qrcode library used by digital_ticket
package-lock.json
README.md                  mentions server/bookings.js
docs/SPRINT_2.md
```

After pulling this commit, everyone runs `npm install` once to get the `qrcode` library.
The new menu links show "page not found" until each owner below has pushed their pages.

## 2. Chan Hao Wen – Package 3 Booking, Cancellation and History

| Program | Server | Screen |
|---|---|---|
| book_seat.js | `server/routes/book_seat.js` | `public/book_seat.html` |
| booking_confirmation.js | `server/routes/booking_confirmation.js` | `public/booking_confirmation.html` |
| manage_bookings.js | `server/routes/manage_bookings.js` | `public/manage_bookings.html` |
| booking_details.js | `server/routes/booking_details.js` | `public/booking_details.html` |

Also `server/bookings.js`: the booking look-ups shared by these four programs and by `digital_ticket.js`.

- Messages are the ones in the structured English for processes 5.0 and 6.0: "This seat has just been booked, please choose another seat", "You already have a booking on this trip", "This booking can no longer be cancelled", "Your booking has been cancelled".
- A booking reference looks like `BKG-000009`. The QR code holds a separate random 64-character code (`bkg_qr_code`), so nobody can make a ticket from someone else's reference.
- The seat is checked again inside the same database transaction that saves the booking, and the database's unique index refuses a second booking of the same seat. Two students pressing "Book" at the same moment cannot both get it (this is tested).
- Cancelling is allowed until the bus departs. A cancelled seat is free again straight away on everyone's seat map.
- Booking statuses shown to the student: Upcoming, Boarded, Not boarded (departed without boarding), Cancelled, Trip cancelled (cancelled by the administrator).
- Joe's seat map (`trip_seats.html`) shows its "Book this seat" button by itself once `public/book_seat.html` exists. No change to Joe's files is needed.

## 3. Wong Jia Hern – Package 4 QR Tickets (digital ticket only)

| Program | Server | Screen |
|---|---|---|
| digital_ticket.js | `server/routes/digital_ticket.js` | `public/digital_ticket.html` |

- Needs Hao Wen's `server/bookings.js` and the `qrcode` library from Ian's commit.
- Ticket statuses: Valid (shows the QR code), Used (boarded; QR shown faded), Expired, Cancelled, Trip cancelled (no QR code).
- The ticket page refreshes every 5 seconds, so it changes to "Used" as soon as staff scan it.
- `GET /api/digital_ticket/<ref>/qr.svg` gives the QR code as an image; the booking confirmation page uses it.
- Sprint 3 (still to do): `staff_trips`, `validate_boarding` and `passenger_list`. `validate_boarding` finds the booking by `bkg_qr_code`, then sets `bkg_boarded = 'Y'` and `bkg_boarded_at`.

## 4. Lee Weng Tim – Package 5 Admin Buses, Routes and Schedules

| Program | Server | Screen |
|---|---|---|
| manage_buses.js | `server/routes/manage_buses.js` | `public/manage_buses.html` |
| manage_routes.js | `server/routes/manage_routes.js` | `public/manage_routes.html` |
| manage_trips.js | `server/routes/manage_trips.js` | `public/manage_trips.html` |

- Messages from the structured English for process 8.0: "Please complete all fields correctly", "This bus already has a trip at that time", "Details saved".
- Buses: plate number 2 to 10 letters and digits (stored in capitals), 1 to 99 seats. A bus cannot go under maintenance while it has upcoming trips, and its seats cannot be reduced below a seat that is already booked.
- Routes: name 3 to 50 characters and unique; From and To up to 40 characters and different.
- Trips: only active buses, only future dates and times. If students have booked a trip, its time and bus can change but its date and route cannot (cancel it instead), and the new bus must have enough seats for the highest seat already booked.
- Cancelling a trip keeps the students' bookings, which then show as "Trip cancelled" and lose their QR code.
- There is no delete: the database keeps buses, routes and trips that bookings point to (ON DELETE RESTRICT).

## How each owner commits

```
git pull
(copy your files into the same folders in your copy of the repo)
npm install
npm run db:reset
npm start            (check your pages at http://localhost:3000)
git add <your files>
git commit -m "Add <what you added>"
git push
```

## Tested before hand-off

92 automated checks against a running server, all passing:

- **Booking:**
  - Every structured English message, seat range checks, and cancelled and departed trips.
  - Two students booking the same seat at the same moment.
  - Booking again after cancelling.
- **Privacy:** one student cannot see or cancel another student's booking or ticket.
- **Digital tickets:** every ticket status, the QR image, and roles (staff and students kept out of admin pages, staff cannot book).
- **Admin:**
  - Bus, route and trip validation, duplicate plates and route names, and maintenance rules.
  - Capacity below a booked seat, bus clashes when adding and when editing, and editing a booked trip.
  - Cancelling trips, and what the student then sees.

The 52 Sprint 1 checks were run again and still pass.
The pages were also checked in a browser: booking a seat from the seat map, the confirmation with its QR code, the digital ticket, My bookings, and the admin Trips (including the clash message), Buses and Routes pages.

## Next sprint

Sprint 3 (see `docs/PROGRAMS.md`): Package 4 `staff_trips`, `validate_boarding`, `passenger_list`; Package 6 `admin_dashboard`, `manage_users`, `view_reservations`.
