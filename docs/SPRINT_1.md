# Sprint 1 – Hand-off

Sprint 1 builds the shared foundation plus Package 1 (accounts) and Package 2 (trips and live seats).
Each owner commits **their own files** under their own name. Commit in this order, because Packages 1 and 2 need the foundation:

## 1. Ian Aloysius David – Package 7 (commit first)

```
.gitignore
README.md
package.json
package-lock.json
server.js
server/db.js
server/auth.js
server/validate.js
public/css/style.css
public/js/common.js
public/404.html
docs/PROGRAMS.md
docs/SPRINT_1.md
docs/page_template.html
```

## 2. Isaac Hen Zhi Heng – Package 1 Accounts and Security

| Program | Server | Screen |
|---|---|---|
| sign_up.js | `server/routes/sign_up.js` | `public/sign_up.html` |
| sign_in.js | `server/routes/sign_in.js` | `public/sign_in.html` |
| sign_out.js | `server/routes/sign_out.js` | `public/sign_out.html` |
| recover_password.js | `server/routes/recover_password.js` | `public/recover_password.html` |
| reset_password.js | `server/routes/reset_password.js` | `public/reset_password.html` |
| my_profile.js | `server/routes/my_profile.js` | `public/my_profile.html` |

Still to do in Package 1: real email sending for the reset link (the link is shown on screen and in the server console while developing), and a limit on repeated wrong sign-ins.

## 3. Lam Ming Joe – Package 2 Routes, Schedules and Live Seat Availability

| Program | Server | Screen |
|---|---|---|
| home.js | `server/routes/home.js` | `public/home.html` |
| view_trips.js | `server/routes/view_trips.js` | `public/view_trips.html` |
| trip_seats.js | `server/routes/trip_seats.js` | `public/trip_seats.html` |
| route_timetable.js | `server/routes/route_timetable.js` | `public/route_timetable.html` |

Seat counts and the seat map refresh every 5 seconds (the "real-time" requirement). The "Book this seat" button appears by itself once Package 3 adds `public/book_seat.html`.

## How each owner commits

```
git pull
(copy your files into the same folders in your copy of the repo)
npm install
npm run db:init
npm start            (check your pages at http://localhost:3000)
git add <your files>
git commit -m "Add <what you added>"
git push
```

## Tested before hand-off

52 automated checks against a running server, all passing: every message from the structured English, sign-up rules (APU email, TP number, password format, duplicates), sign-in (wrong password, deactivated account), password reset (expired and reused links), profile updates, role checks, trip search (past and impossible dates, cancelled trips, "no trips" message) and the seat map. The pages were also checked in a browser.

## Next sprint

Sprint 2 (see docs/PROGRAMS.md): Package 3 booking (`book_seat`, `booking_confirmation`, `manage_bookings`, `booking_details`), Package 4 `digital_ticket`, Package 5 admin buses, routes and trips.
