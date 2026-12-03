# APGo – Program and Screen List

One **program** = one screen (`public/<name>.html`) + its server code (`server/routes/<name>.js`).
The program name is the name used in the report for the storyboard (7.0.7) and the unit test plan (7.0.9.2), so the three must always match. Names are lower case with underscores, as the lecturer asked.

25 programs, grouped by package. "Process" is the Level-0 process in the DFD.

| # | Program | Screen / form | Who uses it | Process | Package (owner) | Sprint |
|---|---|---|---|---|---|---|
| 1 | `sign_up.js` | Student sign-up form (name, APU email, TP number, password) | Student | 1.0 Sign-up | 1 · Isaac | 1 |
| 2 | `sign_in.js` | Sign-in form (email id, password) | All | 2.0 Sign-in / Sign-out | 1 · Isaac | 1 |
| 3 | `sign_out.js` | "You have signed out" page | All | 2.0 Sign-in / Sign-out | 1 · Isaac | 1 |
| 4 | `recover_password.js` | Forgot password form (email id) | All | 3.0 Recover Password | 1 · Isaac | 1 |
| 5 | `reset_password.js` | New password form (from the reset link) | All | 3.0 Recover Password | 1 · Isaac | 1 |
| 6 | `my_profile.js` | My profile: view details, change contact number and password | All | 1.0 / 3.0 | 1 · Isaac | 1 |
| 7 | `home.js` | Student home: today's next departures and quick links | Student | 4.0 View Trips | 2 · Joe | 1 |
| 8 | `view_trips.js` | Trip search: pick route and date, list trips with seats remaining (live) | Student | 4.0 View Trips | 2 · Joe | 1 |
| 9 | `trip_seats.js` | Seat map for one trip: free and taken seats (live) | Student | 4.0 View Trips | 2 · Joe | 1 |
| 10 | `route_timetable.js` | Route timetable: every route and its departures for the week | All | 4.0 View Trips | 2 · Joe | 1 |
| 11 | `book_seat.js` | Confirm booking for the chosen seat | Student | 5.0 Book a Seat | 3 · Hao Wen | 2 |
| 12 | `booking_confirmation.js` | Booking confirmed: reference and seat | Student | 5.0 Book a Seat | 3 · Hao Wen | 2 |
| 13 | `manage_bookings.js` | My bookings: upcoming and past | Student | 6.0 Manage Bookings | 3 · Hao Wen | 2 |
| 14 | `booking_details.js` | One booking: details and cancel button | Student | 6.0 Manage Bookings | 3 · Hao Wen | 2 |
| 15 | `digital_ticket.js` | Digital ticket with QR code | Student | 7.0 Validate Ticket & Boarding | 4 · Jia Hern | 2 |
| 16 | `staff_trips.js` | Shuttle staff: today's assigned trips | Shuttle staff | 7.0 Validate Ticket & Boarding | 4 · Jia Hern | 3 |
| 17 | `validate_boarding.js` | Scan or enter a QR code, show valid / invalid / already used | Shuttle staff | 7.0 Validate Ticket & Boarding | 4 · Jia Hern | 3 |
| 18 | `passenger_list.js` | Passenger list for a trip with boarded status | Shuttle staff | 7.0 Validate Ticket & Boarding | 4 · Jia Hern | 3 |
| 19 | `manage_buses.js` | Bus list, add / edit bus, set maintenance | Administrator | 8.0 Manage Buses, Routes & Schedules | 5 · Weng Tim | 2 |
| 20 | `manage_routes.js` | Route list, add / edit route | Administrator | 8.0 Manage Buses, Routes & Schedules | 5 · Weng Tim | 2 |
| 21 | `manage_trips.js` | Trip schedule: add / edit / cancel trips | Administrator | 8.0 Manage Buses, Routes & Schedules | 5 · Weng Tim | 2 |
| 22 | `admin_dashboard.js` | Administrator dashboard: today's trips, bookings, occupancy | Administrator | 10.0 Reservations, Dashboard & Reports | 6 · Ivan | 3 |
| 23 | `manage_users.js` | User accounts: add staff / admin, activate or deactivate | Administrator | 9.0 Manage User Accounts | 6 · Ivan | 3 |
| 24 | `view_reservations.js` | All reservations with filters | Administrator | 10.0 Reservations, Dashboard & Reports | 6 · Ivan | 3 |
| 25 | `reports.js` | Reports: bookings per trip, occupancy, boarding, peak times | Administrator | 10.0 Reservations, Dashboard & Reports | 6 · Ivan | 4 |

Package 7 (Ian) owns the shared foundation every program uses: `server.js`, `server/db.js`, `server/auth.js`, `server/validate.js`, `public/css/style.css`, `public/js/common.js` and the `database/` folder.

## What this means for the report

- **7.0.7 Interface design**: one storyboard per row above (25), captioned with the program name.
- **7.0.8 Report design**: the four reports produced by `reports.js` (bookings per trip, seat occupancy, boarding records, peak travel times), plus the digital ticket from `digital_ticket.js` if you want a fifth.
- **7.0.9.2 Unit test plans**: one plan per row above (25), at least 10 test cases each, using the same program name.
- **7.0.5 Structured English and flowcharts**: each process names the program(s) that carry it out, matching this list. Process 8.0 names all three of its programs: `manage_buses.js`, `manage_routes.js` and `manage_trips.js`.
